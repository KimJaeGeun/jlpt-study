import { Module } from "@nestjs/common";
import { ProgressModule } from "./modules/progress/progress.module";

@Module({ imports: [ProgressModule] })
export class AppModule {}
