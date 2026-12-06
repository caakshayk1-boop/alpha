import {sqliteTable,text,integer,primaryKey,uniqueIndex} from 'drizzle-orm/sqlite-core';
export const people=sqliteTable('circle_people',{id:text('id').primaryKey(),name:text('name').notNull()});
export const circles=sqliteTable('circles',{id:text('id').primaryKey(),owner:text('owner').notNull(),name:text('name').notNull(),inviteHash:text('invite_hash').notNull().unique(),created:integer('created').notNull()});
export const members=sqliteTable('circle_members',{circle:text('circle').notNull(),user:text('user').notNull(),policy:text('policy').notNull().default('{}')},t=>[primaryKey({columns:[t.circle,t.user]})]);
export const follows=sqliteTable('circle_follows',{circle:text('circle').notNull(),follower:text('follower').notNull(),following:text('following').notNull()},t=>[primaryKey({columns:[t.circle,t.follower,t.following]})]);
export const posts=sqliteTable('circle_posts',{id:text('id').primaryKey(),circle:text('circle').notNull(),user:text('user').notNull(),day:text('day').notNull(),payload:text('payload').notNull(),created:integer('created').notNull()},t=>[uniqueIndex('one_post_per_day').on(t.circle,t.user,t.day)]);
export const blocks=sqliteTable('circle_blocks',{circle:text('circle').notNull(),user:text('user').notNull()},t=>[primaryKey({columns:[t.circle,t.user]})]);
