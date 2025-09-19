import { afterEach, beforeEach, describe, expect, it } from 'bun:test';
import { resetDB, createDB } from '../helpers';
import { db } from '../db';
import { usersTable, topicsTable, conversationsTable, messagesTable } from '../db/schema';
import { getConversationMessages } from '../handlers/get_conversation_messages';

// Test data
const testUser = {
  email: 'test@example.com',
  password_hash: 'hashedpassword',
  username: 'testuser',
  current_level: 1
};

const testTopic = {
  level: 1,
  name: 'Daily Routines',
  description: 'Practice talking about your daily activities'
};

const testConversation = {
  title: 'Morning Routine Practice'
};

describe('getConversationMessages', () => {
  beforeEach(createDB);
  afterEach(resetDB);

  it('should return empty array for conversation with no messages', async () => {
    // Create prerequisite data
    const [user] = await db.insert(usersTable).values(testUser).returning().execute();
    const [topic] = await db.insert(topicsTable).values(testTopic).returning().execute();
    const [conversation] = await db.insert(conversationsTable).values({
      ...testConversation,
      user_id: user.id,
      topic_id: topic.id
    }).returning().execute();

    const result = await getConversationMessages(conversation.id);

    expect(result).toEqual([]);
  });

  it('should return messages in chronological order', async () => {
    // Create prerequisite data
    const [user] = await db.insert(usersTable).values(testUser).returning().execute();
    const [topic] = await db.insert(topicsTable).values(testTopic).returning().execute();
    const [conversation] = await db.insert(conversationsTable).values({
      ...testConversation,
      user_id: user.id,
      topic_id: topic.id
    }).returning().execute();

    // Create messages with specific timestamps
    const now = new Date();
    const message1Time = new Date(now.getTime() - 10000); // 10 seconds ago
    const message2Time = new Date(now.getTime() - 5000);  // 5 seconds ago
    const message3Time = new Date(now.getTime());         // now

    // Insert messages in reverse chronological order to test sorting
    await db.insert(messagesTable).values([
      {
        conversation_id: conversation.id,
        sender_type: 'bot',
        content: 'Third message (latest)',
        created_at: message3Time
      },
      {
        conversation_id: conversation.id,
        sender_type: 'user',
        content: 'First message (earliest)',
        created_at: message1Time
      },
      {
        conversation_id: conversation.id,
        sender_type: 'bot',
        content: 'Second message (middle)',
        created_at: message2Time
      }
    ]).execute();

    const result = await getConversationMessages(conversation.id);

    expect(result).toHaveLength(3);
    expect(result[0].content).toBe('First message (earliest)');
    expect(result[1].content).toBe('Second message (middle)');
    expect(result[2].content).toBe('Third message (latest)');
    
    // Verify timestamps are in ascending order
    expect(result[0].created_at.getTime()).toBeLessThan(result[1].created_at.getTime());
    expect(result[1].created_at.getTime()).toBeLessThan(result[2].created_at.getTime());
  });

  it('should return messages with all required fields', async () => {
    // Create prerequisite data
    const [user] = await db.insert(usersTable).values(testUser).returning().execute();
    const [topic] = await db.insert(topicsTable).values(testTopic).returning().execute();
    const [conversation] = await db.insert(conversationsTable).values({
      ...testConversation,
      user_id: user.id,
      topic_id: topic.id
    }).returning().execute();

    // Create messages with corrections and suggestions
    await db.insert(messagesTable).values([
      {
        conversation_id: conversation.id,
        sender_type: 'user',
        content: 'I wake up at 7 AM every days.',
        grammar_corrections: 'Change "days" to "day" - "I wake up at 7 AM every day."',
        vocabulary_suggestions: null
      },
      {
        conversation_id: conversation.id,
        sender_type: 'bot',
        content: 'Great! What do you do after waking up?',
        grammar_corrections: null,
        vocabulary_suggestions: 'morning routine, breakfast, shower, get dressed'
      }
    ]).execute();

    const result = await getConversationMessages(conversation.id);

    expect(result).toHaveLength(2);
    
    // Verify first message (user)
    expect(result[0].id).toBeDefined();
    expect(result[0].conversation_id).toBe(conversation.id);
    expect(result[0].sender_type).toBe('user');
    expect(result[0].content).toBe('I wake up at 7 AM every days.');
    expect(result[0].grammar_corrections).toBe('Change "days" to "day" - "I wake up at 7 AM every day."');
    expect(result[0].vocabulary_suggestions).toBeNull();
    expect(result[0].created_at).toBeInstanceOf(Date);

    // Verify second message (bot)
    expect(result[1].id).toBeDefined();
    expect(result[1].conversation_id).toBe(conversation.id);
    expect(result[1].sender_type).toBe('bot');
    expect(result[1].content).toBe('Great! What do you do after waking up?');
    expect(result[1].grammar_corrections).toBeNull();
    expect(result[1].vocabulary_suggestions).toBe('morning routine, breakfast, shower, get dressed');
    expect(result[1].created_at).toBeInstanceOf(Date);
  });

  it('should only return messages for the specified conversation', async () => {
    // Create prerequisite data
    const [user] = await db.insert(usersTable).values(testUser).returning().execute();
    const [topic] = await db.insert(topicsTable).values(testTopic).returning().execute();
    
    // Create two conversations
    const [conversation1] = await db.insert(conversationsTable).values({
      ...testConversation,
      title: 'Conversation 1',
      user_id: user.id,
      topic_id: topic.id
    }).returning().execute();

    const [conversation2] = await db.insert(conversationsTable).values({
      ...testConversation,
      title: 'Conversation 2',
      user_id: user.id,
      topic_id: topic.id
    }).returning().execute();

    // Add messages to both conversations
    await db.insert(messagesTable).values([
      {
        conversation_id: conversation1.id,
        sender_type: 'user',
        content: 'Message in conversation 1'
      },
      {
        conversation_id: conversation1.id,
        sender_type: 'bot',
        content: 'Response in conversation 1'
      },
      {
        conversation_id: conversation2.id,
        sender_type: 'user',
        content: 'Message in conversation 2'
      }
    ]).execute();

    const result1 = await getConversationMessages(conversation1.id);
    const result2 = await getConversationMessages(conversation2.id);

    expect(result1).toHaveLength(2);
    expect(result2).toHaveLength(1);
    
    expect(result1[0].content).toBe('Message in conversation 1');
    expect(result1[1].content).toBe('Response in conversation 1');
    expect(result2[0].content).toBe('Message in conversation 2');
  });

  it('should throw error for non-existent conversation', async () => {
    const nonExistentId = 999;

    await expect(getConversationMessages(nonExistentId)).rejects.toThrow(/conversation with id 999 not found/i);
  });

  it('should handle mixed sender types correctly', async () => {
    // Create prerequisite data
    const [user] = await db.insert(usersTable).values(testUser).returning().execute();
    const [topic] = await db.insert(topicsTable).values(testTopic).returning().execute();
    const [conversation] = await db.insert(conversationsTable).values({
      ...testConversation,
      user_id: user.id,
      topic_id: topic.id
    }).returning().execute();

    // Create alternating user/bot messages
    await db.insert(messagesTable).values([
      {
        conversation_id: conversation.id,
        sender_type: 'bot',
        content: 'Hello! How are you today?'
      },
      {
        conversation_id: conversation.id,
        sender_type: 'user',
        content: 'I am fine, thank you.'
      },
      {
        conversation_id: conversation.id,
        sender_type: 'bot',
        content: 'That\'s great to hear!'
      },
      {
        conversation_id: conversation.id,
        sender_type: 'user',
        content: 'What should we talk about?'
      }
    ]).execute();

    const result = await getConversationMessages(conversation.id);

    expect(result).toHaveLength(4);
    expect(result[0].sender_type).toBe('bot');
    expect(result[1].sender_type).toBe('user');
    expect(result[2].sender_type).toBe('bot');
    expect(result[3].sender_type).toBe('user');
  });
});