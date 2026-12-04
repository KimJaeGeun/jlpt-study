import { Module } from "@nestjs/common";
import { ProgressModule } from "./modules/progress/progress.module";
import { SuggestionsModule } from "./modules/suggestions/suggestions.module";

@Module({ imports: [ProgressModule, SuggestionsModule] })
export class AppModule {}
