import { db } from '../db';
import { conversationsTable, usersTable, topicsTable } from '../db/schema';
import { type CreateConversationInput, type Conversation } from '../schema';
import { eq } from 'drizzle-orm';

export const createConversation = async (input: CreateConversationInput): Promise<Conversation> => {
  try {
    // Validate that user exists
    const user = await db.select()
      .from(usersTable)
      .where(eq(usersTable.id, input.user_id))
      .limit(1)
      .execute();

    if (user.length === 0) {
      throw new Error(`User with id ${input.user_id} not found`);
    }

    // Validate that topic exists
    const topic = await db.select()
      .from(topicsTable)
      .where(eq(topicsTable.id, input.topic_id))
      .limit(1)
      .execute();

    if (topic.length === 0) {
      throw new Error(`Topic with id ${input.topic_id} not found`);
    }

    // Create new conversation record
    const result = await db.insert(conversationsTable)
      .values({
        user_id: input.user_id,
        topic_id: input.topic_id,
        title: input.title
      })
      .returning()
      .execute();

    return result[0];
  } catch (error) {
    console.error('Conversation creation failed:', error);
    throw error;
  }
};