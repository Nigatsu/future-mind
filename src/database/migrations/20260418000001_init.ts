import type { Knex } from 'knex';

export async function up(knex: Knex): Promise<void> {
  await knex.schema.createTable('images', (t) => {
    t.string('id').primary();
    t.string('title').notNullable();
    t.string('filename').notNullable().unique();
    t.string('original_filename').notNullable();
    t.string('mime_type').notNullable();
    t.integer('width').notNullable();
    t.integer('height').notNullable();
    t.integer('size_bytes').notNullable();
    t.string('created_at').notNullable();
  });

  await knex.raw('CREATE INDEX images_title_nocase ON images (title COLLATE NOCASE)');
  await knex.raw('CREATE INDEX images_created_at ON images (created_at)');
}

export async function down(knex: Knex): Promise<void> {
  await knex.schema.dropTableIfExists('images');
}
