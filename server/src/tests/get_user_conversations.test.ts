import { afterEach, beforeEach, describe, expect, it } from 'bun:test';
import { resetDB, createDB } from '../helpers';
import { db } from '../db';
import { usersTable, topicsTable, conversationsTable } from '../db/schema';
import { getUserConversations } from '../handlers/get_user_conversations';

describe('getUserConversations', () => {
  beforeEach(createDB);
  afterEach(resetDB);

  it('should return empty array for user with no conversations', async () => {
    // Create a user with no conversations
    const userResult = await db.insert(usersTable)
      .values({
        email: 'test@example.com',
        password_hash: 'hash123',
        username: 'testuser',
        current_level: 1
      })
      .returning()
      .execute();

    const userId = userResult[0].id;

    const conversations = await getUserConversations(userId);

    expect(conversations).toEqual([]);
  });

  it('should return conversations ordered by updated_at (most recent first)', async () => {
    // Create prerequisite data
    const userResult = await db.insert(usersTable)
      .values({
        email: 'test@example.com',
        password_hash: 'hash123',
        username: 'testuser',
        current_level: 1
      })
      .returning()
      .execute();

    const topicResult = await db.insert(topicsTable)
      .values({
        level: 1,
        name: 'Test Topic',
        description: 'A topic for testing'
      })
      .returning()
      .execute();

    const userId = userResult[0].id;
    const topicId = topicResult[0].id;

    // Create conversations with different update times
    const olderDate = new Date('2024-01-01T10:00:00Z');
    const newerDate = new Date('2024-01-02T10:00:00Z');

    const conversationResults = await db.insert(conversationsTable)
      .values([
        {
          user_id: userId,
          topic_id: topicId,
          title: 'Older Conversation',
          created_at: olderDate,
          updated_at: olderDate
        },
        {
          user_id: userId,
          topic_id: topicId,
          title: 'Newer Conversation',
          created_at: newerDate,
          updated_at: newerDate
        }
      ])
      .returning()
      .execute();

    const conversations = await getUserConversations(userId);

    expect(conversations).toHaveLength(2);
    // Most recent should be first
    expect(conversations[0].title).toEqual('Newer Conversation');
    expect(conversations[1].title).toEqual('Older Conversation');
    expect(conversations[0].updated_at).toEqual(newerDate);
    expect(conversations[1].updated_at).toEqual(olderDate);
  });

  it('should return only conversations for the specified user', async () => {
    // Create two users
    const userResults = await db.insert(usersTable)
      .values([
        {
          email: 'user1@example.com',
          password_hash: 'hash123',
          username: 'user1',
          current_level: 1
        },
        {
          email: 'user2@example.com',
          password_hash: 'hash456',
          username: 'user2',
          current_level: 2
        }
      ])
      .returning()
      .execute();

    const topicResult = await db.insert(topicsTable)
      .values({
        level: 1,
        name: 'Test Topic',
        description: 'A topic for testing'
      })
      .returning()
      .execute();

    const user1Id = userResults[0].id;
    const user2Id = userResults[1].id;
    const topicId = topicResult[0].id;

    // Create conversations for both users
    await db.insert(conversationsTable)
      .values([
        {
          user_id: user1Id,
          topic_id: topicId,
          title: 'User 1 Conversation 1'
        },
        {
          user_id: user1Id,
          topic_id: topicId,
          title: 'User 1 Conversation 2'
        },
        {
          user_id: user2Id,
          topic_id: topicId,
          title: 'User 2 Conversation'
        }
      ])
      .returning()
      .execute();

    // Get conversations for user 1
    const user1Conversations = await getUserConversations(user1Id);

    expect(user1Conversations).toHaveLength(2);
    expect(user1Conversations.every(conv => conv.user_id === user1Id)).toBe(true);
    expect(user1Conversations.some(conv => conv.title === 'User 1 Conversation 1')).toBe(true);
    expect(user1Conversations.some(conv => conv.title === 'User 1 Conversation 2')).toBe(true);
    expect(user1Conversations.some(conv => conv.title === 'User 2 Conversation')).toBe(false);
  });

  it('should include all conversation fields', async () => {
    // Create prerequisite data
    const userResult = await db.insert(usersTable)
      .values({
        email: 'test@example.com',
        password_hash: 'hash123',
        username: 'testuser',
        current_level: 1
      })
      .returning()
      .execute();

    const topicResult = await db.insert(topicsTable)
      .values({
        level: 1,
        name: 'Test Topic',
        description: 'A topic for testing'
      })
      .returning()
      .execute();

    const userId = userResult[0].id;
    const topicId = topicResult[0].id;

    await db.insert(conversationsTable)
      .values({
        user_id: userId,
        topic_id: topicId,
        title: 'Test Conversation'
      })
      .returning()
      .execute();

    const conversations = await getUserConversations(userId);

    expect(conversations).toHaveLength(1);
    const conversation = conversations[0];

    // Verify all required fields are present
    expect(conversation.id).toBeDefined();
    expect(conversation.user_id).toEqual(userId);
    expect(conversation.topic_id).toEqual(topicId);
    expect(conversation.title).toEqual('Test Conversation');
    expect(conversation.created_at).toBeInstanceOf(Date);
    expect(conversation.updated_at).toBeInstanceOf(Date);
  });

  it('should throw error when user does not exist', async () => {
    const nonExistentUserId = 999;

    await expect(getUserConversations(nonExistentUserId))
      .rejects.toThrow(/User with id 999 not found/i);
  });

  it('should handle multiple conversations with complex ordering', async () => {
    // Create prerequisite data
    const userResult = await db.insert(usersTable)
      .values({
        email: 'test@example.com',
        password_hash: 'hash123',
        username: 'testuser',
        current_level: 1
      })
      .returning()
      .execute();

    const topicResult = await db.insert(topicsTable)
      .values({
        level: 1,
        name: 'Test Topic',
        description: 'A topic for testing'
      })
      .returning()
      .execute();

    const userId = userResult[0].id;
    const topicId = topicResult[0].id;

    // Create conversations with specific timestamps to test ordering
    const timestamps = [
      new Date('2024-01-01T10:00:00Z'), // oldest
      new Date('2024-01-03T10:00:00Z'), // newest
      new Date('2024-01-02T10:00:00Z')  // middle
    ];

    await db.insert(conversationsTable)
      .values([
        {
          user_id: userId,
          topic_id: topicId,
          title: 'First Created',
          created_at: timestamps[0],
          updated_at: timestamps[0]
        },
        {
          user_id: userId,
          topic_id: topicId,
          title: 'Last Updated',
          created_at: timestamps[2],
          updated_at: timestamps[1] // This should be first in results
        },
        {
          user_id: userId,
          topic_id: topicId,
          title: 'Middle Updated',
          created_at: timestamps[1],
          updated_at: timestamps[2]
        }
      ])
      .returning()
      .execute();

    const conversations = await getUserConversations(userId);

    expect(conversations).toHaveLength(3);
    // Should be ordered by updated_at desc
    expect(conversations[0].title).toEqual('Last Updated');
    expect(conversations[1].title).toEqual('Middle Updated');
    expect(conversations[2].title).toEqual('First Created');
  });
});