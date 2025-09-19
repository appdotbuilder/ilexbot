import { db } from '../db';
import { conversationsTable, messagesTable } from '../db/schema';
import { type Message } from '../schema';
import { eq, asc } from 'drizzle-orm';

export const getConversationMessages = async (conversationId: number): Promise<Message[]> => {
  try {
    // First validate that the conversation exists
    const conversation = await db.select()
      .from(conversationsTable)
      .where(eq(conversationsTable.id, conversationId))
      .execute();

    if (conversation.length === 0) {
      throw new Error(`Conversation with id ${conversationId} not found`);
    }

    // Fetch all messages for the conversation ordered by created_at
    const messages = await db.select()
      .from(messagesTable)
      .where(eq(messagesTable.conversation_id, conversationId))
      .orderBy(asc(messagesTable.created_at))
      .execute();

    return messages;
  } catch (error) {
    console.error('Get conversation messages failed:', error);
    throw error;
  }
};