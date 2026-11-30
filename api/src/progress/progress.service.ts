import { Injectable } from "@nestjs/common";
import { env } from "cloudflare:workers";
import type { ProgressRecordDto, ProgressRevisionDto, SaveProgressDto } from "./progress.dto";

@Injectable()
export class ProgressService {
  async find(username: string): Promise<ProgressRecordDto> {
    const row = await env.DB.prepare(
      "SELECT state_json, revision FROM study_progress WHERE username = ?",
    ).bind(username).first<{ state_json: string; revision: number }>();
    return row ? { state: JSON.parse(row.state_json), revision: row.revision } : { state: null, revision: 0 };
  }

  async save(username: string, { revision, state }: SaveProgressDto): Promise<ProgressRevisionDto | null> {
    const stateJson = JSON.stringify(state);
    const result = revision === 0
      ? await env.DB.prepare(
        "INSERT INTO study_progress (username, state_json) VALUES (?, ?) ON CONFLICT DO NOTHING",
      ).bind(username, stateJson).run()
      : await env.DB.prepare(
        "UPDATE study_progress SET state_json = ?, revision = revision + 1, updated_at = CURRENT_TIMESTAMP " +
        "WHERE username = ? AND revision = ?",
      ).bind(stateJson, username, revision).run();

    return result.meta.changes ? { revision: revision + 1 } : null;
  }
}
