import { db } from '../db';
import { messagesTable, conversationsTable, usersTable, topicsTable } from '../db/schema';
import { type SendMessageInput, type Message } from '../schema';
import { eq } from 'drizzle-orm';

export const sendMessage = async (input: SendMessageInput): Promise<Message> => {
  try {
    // 1. Validate that conversation exists and get conversation details
    const conversationResult = await db.select({
      conversation_id: conversationsTable.id,
      user_id: conversationsTable.user_id,
      topic_id: conversationsTable.topic_id,
      topic_level: topicsTable.level,
      topic_name: topicsTable.name,
      user_level: usersTable.current_level
    })
    .from(conversationsTable)
    .innerJoin(topicsTable, eq(conversationsTable.topic_id, topicsTable.id))
    .innerJoin(usersTable, eq(conversationsTable.user_id, usersTable.id))
    .where(eq(conversationsTable.id, input.conversation_id))
    .execute();

    if (conversationResult.length === 0) {
      throw new Error(`Conversation with id ${input.conversation_id} not found`);
    }

    const conversationData = conversationResult[0];

    // 2. Create user message record
    const userMessageResult = await db.insert(messagesTable)
      .values({
        conversation_id: input.conversation_id,
        sender_type: 'user',
        content: input.content,
        grammar_corrections: null, // User messages don't have corrections
        vocabulary_suggestions: null // User messages don't have suggestions
      })
      .returning()
      .execute();

    const userMessage = userMessageResult[0];

    // 3. Process message content for grammar and vocabulary analysis
    const grammarCorrections = analyzeGrammar(input.content);
    const vocabularySuggestions = analyzeVocabulary(input.content, conversationData.user_level);

    // 4. Generate bot response based on topic and user level
    const botResponse = generateBotResponse(
      input.content,
      conversationData.topic_name,
      conversationData.user_level,
      conversationData.topic_level
    );

    // 5. Create bot message record with corrections and suggestions
    await db.insert(messagesTable)
      .values({
        conversation_id: input.conversation_id,
        sender_type: 'bot',
        content: botResponse,
        grammar_corrections: grammarCorrections,
        vocabulary_suggestions: vocabularySuggestions
      })
      .execute();

    // 6. Return the user message (bot response will be fetched separately)
    return {
      id: userMessage.id,
      conversation_id: userMessage.conversation_id,
      sender_type: userMessage.sender_type,
      content: userMessage.content,
      grammar_corrections: userMessage.grammar_corrections,
      vocabulary_suggestions: userMessage.vocabulary_suggestions,
      created_at: userMessage.created_at
    };
  } catch (error) {
    console.error('Message sending failed:', error);
    throw error;
  }
};

// Simple grammar analysis function
function analyzeGrammar(content: string): string | null {
  const issues: string[] = [];
  
  // Basic grammar checks
  if (!content.trim().endsWith('.') && !content.trim().endsWith('!') && !content.trim().endsWith('?')) {
    issues.push('Consider ending your sentence with proper punctuation.');
  }
  
  // Check for double spaces
  if (content.includes('  ')) {
    issues.push('Avoid using double spaces between words.');
  }
  
  // Check capitalization at start
  if (content.trim().length > 0 && content.trim()[0] !== content.trim()[0].toUpperCase()) {
    issues.push('Remember to capitalize the first letter of your sentence.');
  }
  
  return issues.length > 0 ? issues.join(' ') : null;
}

// Simple vocabulary analysis function
function analyzeVocabulary(content: string, userLevel: number): string | null {
  const suggestions: string[] = [];
  const words = content.toLowerCase().split(/\s+/);
  
  // Level-based vocabulary suggestions
  if (userLevel === 1) {
    // Beginner suggestions
    if (words.includes('good')) {
      suggestions.push('Try using "excellent" or "wonderful" instead of "good".');
    }
    if (words.includes('bad')) {
      suggestions.push('Consider using "terrible" or "awful" instead of "bad".');
    }
  } else if (userLevel === 2) {
    // Intermediate suggestions
    if (words.includes('very')) {
      suggestions.push('Instead of "very", try using more specific adjectives like "extremely" or "incredibly".');
    }
    if (words.includes('good')) {
      suggestions.push('Try using "excellent" or "wonderful" instead of "good".');
    }
    if (words.includes('bad')) {
      suggestions.push('Consider using "terrible" or "awful" instead of "bad".');
    }
  } else {
    // Advanced suggestions
    if (words.includes('thing')) {
      suggestions.push('Consider replacing "thing" with a more specific noun.');
    }
  }
  
  return suggestions.length > 0 ? suggestions.join(' ') : null;
}

// Simple bot response generation function
function generateBotResponse(
  userMessage: string, 
  topicName: string, 
  userLevel: number, 
  topicLevel: number
): string {
  const responses = [
    `That's an interesting point about ${topicName}! Can you tell me more?`,
    `I understand you're discussing ${topicName}. What do you think about this topic?`,
    `Great! Let's continue exploring ${topicName} together. What would you like to know?`,
    `Thank you for sharing your thoughts on ${topicName}. How does this relate to your experience?`
  ];
  
  // Adjust complexity based on user level
  if (userLevel === 1) {
    return `Nice! I like talking about ${topicName}. What do you think?`;
  } else if (userLevel === 3) {
    return `Your perspective on ${topicName} is fascinating. Could you elaborate on the implications of what you've mentioned?`;
  }
  
  // Return random response for intermediate level
  return responses[Math.floor(Math.random() * responses.length)];
}