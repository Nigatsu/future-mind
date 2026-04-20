import { Global, Inject, Logger, Module, OnModuleDestroy } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { Knex } from 'knex';
import { KNEX_TOKEN, buildKnex } from './knex.provider';

@Global()
@Module({
  providers: [
    {
      provide: KNEX_TOKEN,
      inject: [ConfigService],
      useFactory: async (config: ConfigService): Promise<Knex> => {
        const dbFile = config.get<string>('DB_FILE');
        if (!dbFile) throw new Error('DB_FILE not configured');
        const db = buildKnex(dbFile);
        await db.migrate.latest();
        Logger.log('Database migrations applied', 'Database');
        return db;
      },
    },
  ],
  exports: [KNEX_TOKEN],
})
export class DatabaseModule implements OnModuleDestroy {
  constructor(@Inject(KNEX_TOKEN) private readonly db: Knex) {}
  async onModuleDestroy(): Promise<void> {
    await this.db.destroy();
  }
}
