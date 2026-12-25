import {sqliteTable,text,integer,index} from 'drizzle-orm/sqlite-core'
export const board=sqliteTable('board',{
 id:text('id').primaryKey(),room:text('room').notNull(),wallet:text('wallet').notNull(),
 action:text('action').notNull(),body:text('body').notNull(),target:text('target').notNull(),
 created:integer('created').notNull()
},t=>[index('by_room').on(t.room,t.action,t.created),index('by_sender').on(t.wallet,t.created),index('by_target').on(t.target,t.created)])

export const mediaLimits=sqliteTable('media_limits',{
 id:text('id').primaryKey(),count:integer('count').notNull(),expires:integer('expires').notNull()
},t=>[index('media_expiry').on(t.expires)])
