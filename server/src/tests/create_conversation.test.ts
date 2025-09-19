import { afterEach, beforeEach, describe, expect, it } from 'bun:test';
import { resetDB, createDB } from '../helpers';
import { db } from '../db';
import { conversationsTable, usersTable, topicsTable } from '../db/schema';
import { type CreateConversationInput } from '../schema';
import { createConversation } from '../handlers/create_conversation';
import { eq } from 'drizzle-orm';

// Test data
const testUser = {
  email: 'test@example.com',
  password_hash: 'hashed_password',
  username: 'testuser',
  current_level: 1
};

const testTopic = {
  level: 1,
  name: 'Basic Conversation',
  description: 'Learn basic conversational skills'
};

const testInput: CreateConversationInput = {
  user_id: 1, // Will be set after creating user
  topic_id: 1, // Will be set after creating topic
  title: 'My First Conversation'
};

describe('createConversation', () => {
  beforeEach(createDB);
  afterEach(resetDB);

  it('should create a conversation with valid user and topic', async () => {
    // Create prerequisite user and topic
    const userResult = await db.insert(usersTable)
      .values(testUser)
      .returning()
      .execute();
    
    const topicResult = await db.insert(topicsTable)
      .values(testTopic)
      .returning()
      .execute();

    const input = {
      ...testInput,
      user_id: userResult[0].id,
      topic_id: topicResult[0].id
    };

    const result = await createConversation(input);

    // Basic field validation
    expect(result.id).toBeDefined();
    expect(result.user_id).toEqual(userResult[0].id);
    expect(result.topic_id).toEqual(topicResult[0].id);
    expect(result.title).toEqual('My First Conversation');
    expect(result.created_at).toBeInstanceOf(Date);
    expect(result.updated_at).toBeInstanceOf(Date);
  });

  it('should save conversation to database', async () => {
    // Create prerequisite user and topic
    const userResult = await db.insert(usersTable)
      .values(testUser)
      .returning()
      .execute();
    
    const topicResult = await db.insert(topicsTable)
      .values(testTopic)
      .returning()
      .execute();

    const input = {
      ...testInput,
      user_id: userResult[0].id,
      topic_id: topicResult[0].id
    };

    const result = await createConversation(input);

    // Query database to verify the conversation was saved
    const conversations = await db.select()
      .from(conversationsTable)
      .where(eq(conversationsTable.id, result.id))
      .execute();

    expect(conversations).toHaveLength(1);
    expect(conversations[0].user_id).toEqual(userResult[0].id);
    expect(conversations[0].topic_id).toEqual(topicResult[0].id);
    expect(conversations[0].title).toEqual('My First Conversation');
    expect(conversations[0].created_at).toBeInstanceOf(Date);
    expect(conversations[0].updated_at).toBeInstanceOf(Date);
  });

  it('should throw error when user does not exist', async () => {
    // Create only topic, no user
    const topicResult = await db.insert(topicsTable)
      .values(testTopic)
      .returning()
      .execute();

    const input = {
      ...testInput,
      user_id: 9999, // Non-existent user ID
      topic_id: topicResult[0].id
    };

    await expect(createConversation(input)).rejects.toThrow(/User with id 9999 not found/i);
  });

  it('should throw error when topic does not exist', async () => {
    // Create only user, no topic
    const userResult = await db.insert(usersTable)
      .values(testUser)
      .returning()
      .execute();

    const input = {
      ...testInput,
      user_id: userResult[0].id,
      topic_id: 9999 // Non-existent topic ID
    };

    await expect(createConversation(input)).rejects.toThrow(/Topic with id 9999 not found/i);
  });

  it('should handle multiple conversations for same user', async () => {
    // Create prerequisite user and topic
    const userResult = await db.insert(usersTable)
      .values(testUser)
      .returning()
      .execute();
    
    const topicResult = await db.insert(topicsTable)
      .values(testTopic)
      .returning()
      .execute();

    const input1 = {
      user_id: userResult[0].id,
      topic_id: topicResult[0].id,
      title: 'First Conversation'
    };

    const input2 = {
      user_id: userResult[0].id,
      topic_id: topicResult[0].id,
      title: 'Second Conversation'
    };

    const result1 = await createConversation(input1);
    const result2 = await createConversation(input2);

    // Both conversations should be created successfully
    expect(result1.id).toBeDefined();
    expect(result2.id).toBeDefined();
    expect(result1.id).not.toEqual(result2.id);
    expect(result1.title).toEqual('First Conversation');
    expect(result2.title).toEqual('Second Conversation');

    // Verify both are saved in database
    const conversations = await db.select()
      .from(conversationsTable)
      .where(eq(conversationsTable.user_id, userResult[0].id))
      .execute();

    expect(conversations).toHaveLength(2);
  });

  it('should handle long conversation titles', async () => {
    // Create prerequisite user and topic
    const userResult = await db.insert(usersTable)
      .values(testUser)
      .returning()
      .execute();
    
    const topicResult = await db.insert(topicsTable)
      .values(testTopic)
      .returning()
      .execute();

    const longTitle = 'This is a very long conversation title that tests how the system handles extensive text input for conversation naming';
    
    const input = {
      user_id: userResult[0].id,
      topic_id: topicResult[0].id,
      title: longTitle
    };

    const result = await createConversation(input);

    expect(result.title).toEqual(longTitle);
    expect(result.id).toBeDefined();

    // Verify it was saved correctly
    const conversations = await db.select()
      .from(conversationsTable)
      .where(eq(conversationsTable.id, result.id))
      .execute();

    expect(conversations[0].title).toEqual(longTitle);
  });
});