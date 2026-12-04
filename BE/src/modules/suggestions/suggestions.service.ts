import { Injectable } from "@nestjs/common";
import { env } from "cloudflare:workers";
import type { NewSuggestion } from "./suggestions.dto";

const pageSize = 20;
const visible = "state IN ('published', 'deleting') AND (state = 'published' OR author_id = ?)";

interface SuggestionSummary {
  id: string;
  title: string;
  createdAt: number;
  hasImage: number;
  isOwner: number;
}

interface StoredSuggestion {
  id: string;
  author_id: string;
  title: string;
  body: string;
  image_type: string | null;
  state: "uploading" | "published" | "deleting";
  created_at: number;
}

function imageKey(id: string) {
  return `suggestions/${id}`;
}

@Injectable()
export class SuggestionsService {
  async list(user: string, requestedPage: number) {
    const count = await env.DB.prepare(`SELECT COUNT(*) AS total FROM suggestions WHERE ${visible}`)
      .bind(user).first<{ total: number }>();
    const totalPages = Math.max(1, Math.ceil((count?.total ?? 0) / pageSize));
    const page = Math.min(requestedPage, totalPages);
    const { results } = await env.DB.prepare(`SELECT id, title, created_at AS createdAt,
      state = 'published' AND image_type IS NOT NULL AS hasImage, author_id = ? AS isOwner
      FROM suggestions WHERE ${visible} ORDER BY created_at DESC, id DESC LIMIT ? OFFSET ?`)
      .bind(user, user, pageSize, (page - 1) * pageSize).all<SuggestionSummary>();
    return { page, totalPages, posts: results.map(post => ({
      ...post, hasImage: Boolean(post.hasImage), isOwner: Boolean(post.isOwner),
    })) };
  }

  private find(id: string) {
    return env.DB.prepare("SELECT * FROM suggestions WHERE id = ? AND state IN ('published', 'deleting')")
      .bind(id).first<StoredSuggestion>();
  }

  async detail(id: string, user: string) {
    const post = await this.find(id);
    if (!post || (post.state === "deleting" && post.author_id !== user)) return null;
    return {
      id, title: post.title, body: post.body, createdAt: post.created_at,
      hasImage: post.state === "published" && Boolean(post.image_type), isOwner: post.author_id === user,
    };
  }

  async create(user: string, { title, body, image }: NewSuggestion) {
    const id = crypto.randomUUID();
    await env.DB.prepare(`INSERT INTO suggestions (id, author_id, title, body, image_type, state, created_at)
      VALUES (?, ?, ?, ?, NULLIF(?, ''), ?, ?)`)
      .bind(id, user, title, body, image?.type ?? "", image ? "uploading" : "published", Date.now()).run();
    if (!image) return id;

    try {
      await env.SUGGESTION_IMAGES.put(imageKey(id), image.bytes);
      await env.DB.prepare("UPDATE suggestions SET state = 'published' WHERE id = ? AND state = 'uploading'").bind(id).run();
    } catch (error) {
      try {
        // A failed response from D1 can follow a committed update.
        if ((await this.find(id))?.state === "published") return id;
        await env.SUGGESTION_IMAGES.delete(imageKey(id));
        await env.DB.prepare("DELETE FROM suggestions WHERE id = ? AND state = 'uploading'").bind(id).run();
      } catch (cleanupError) {
        console.error("Unable to clean up suggestion upload", id, cleanupError);
      }
      throw error;
    }
    return id;
  }

  async image(id: string) {
    const post = await this.find(id);
    if (!post?.image_type || post.state !== "published") return null;
    const object = await env.SUGGESTION_IMAGES.get(imageKey(id));
    return object ? { bytes: await object.arrayBuffer(), type: post.image_type } : null;
  }

  async remove(id: string, user: string) {
    const post = await this.find(id);
    if (!post) return "missing";
    if (post.author_id !== user) return "forbidden";
    if (post.image_type) {
      // Hide the post from other members while preserving an owner-only retry path.
      await env.DB.prepare("UPDATE suggestions SET state = 'deleting' WHERE id = ? AND author_id = ?").bind(id, user).run();
      await env.SUGGESTION_IMAGES.delete(imageKey(id));
    }
    await env.DB.prepare("DELETE FROM suggestions WHERE id = ? AND author_id = ?").bind(id, user).run();
    return "deleted";
  }
}
