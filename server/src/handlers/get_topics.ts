import { type Topic } from '../schema';

export const getTopics = async (): Promise<Topic[]> => {
    // This is a placeholder declaration! Real code should be implemented here.
    // The goal of this handler is:
    // 1. Fetch all available topics from the database
    // 2. Return topics grouped by levels (1, 2, 3)
    // 3. Topics include name, description, and level information
    
    return Promise.resolve([
        // Level 1 topics
        {
            id: 1,
            level: 1,
            name: 'My Daily Routine or Activities',
            description: 'Learn to discuss your daily activities and routines in English',
            created_at: new Date()
        },
        {
            id: 2,
            level: 1,
            name: 'Shopping',
            description: 'Practice shopping conversations and vocabulary',
            created_at: new Date()
        },
        {
            id: 3,
            level: 1,
            name: 'Your Favorite Food',
            description: 'Discuss food preferences and describe meals',
            created_at: new Date()
        },
        // Level 2 topics
        {
            id: 4,
            level: 2,
            name: 'Telling Personal Experiences',
            description: 'Share and discuss personal experiences and stories',
            created_at: new Date()
        },
        {
            id: 5,
            level: 2,
            name: 'Describing an Object (Item or Person)',
            description: 'Learn to provide detailed descriptions of people and objects',
            created_at: new Date()
        },
        {
            id: 6,
            level: 2,
            name: 'Giving "How To" (Procedural) Instructions',
            description: 'Practice giving step-by-step instructions and procedures',
            created_at: new Date()
        },
        // Level 3 topics
        {
            id: 7,
            level: 3,
            name: 'A Tour Guide',
            description: 'Act as a tour guide showing places and providing information',
            created_at: new Date()
        },
        {
            id: 8,
            level: 3,
            name: 'A Storyteller',
            description: 'Tell engaging stories with proper narrative structure',
            created_at: new Date()
        },
        {
            id: 9,
            level: 3,
            name: 'A Sales Marketing',
            description: 'Practice sales conversations and marketing presentations',
            created_at: new Date()
        }
    ] as Topic[]);
};