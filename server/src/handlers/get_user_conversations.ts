import { db } from '../db';
import { conversationsTable, usersTable } from '../db/schema';
import { type Conversation } from '../schema';
import { eq, desc } from 'drizzle-orm';

export const getUserConversations = async (userId: number): Promise<Conversation[]> => {
  try {
    // First validate that the user exists
    const userExists = await db.select({ id: usersTable.id })
      .from(usersTable)
      .where(eq(usersTable.id, userId))
      .limit(1)
      .execute();

    if (userExists.length === 0) {
      throw new Error(`User with id ${userId} not found`);
    }

    // Fetch all conversations for the user, ordered by updated_at (most recent first)
    const conversations = await db.select()
      .from(conversationsTable)
      .where(eq(conversationsTable.user_id, userId))
      .orderBy(desc(conversationsTable.updated_at))
      .execute();

    return conversations;
  } catch (error) {
    console.error('Failed to get user conversations:', error);
    throw error;
  }
};