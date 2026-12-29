const { asc, desc, eq } = require('drizzle-orm');
const { db, schema } = require('./index');

const { chats, messages } = schema;

function deriveTitle(text) {
  const normalized = (text || '').replace(/\s+/g, ' ').trim();
  if (!normalized) return 'New chat';
  return normalized.length > 50 ? `${normalized.slice(0, 47)}...` : normalized;
}

async function listChats() {
  return db
    .select()
    .from(chats)
    .orderBy(desc(chats.updatedAt), desc(chats.id));
}

async function createChat(title = 'New chat') {
  const [chat] = await db
    .insert(chats)
    .values({ title: title || 'New chat' })
    .returning();
  return chat;
}

async function getChatWithMessages(chatId) {
  const [chat] = await db
    .select()
    .from(chats)
    .where(eq(chats.id, chatId))
    .limit(1);

  if (!chat) return null;

  const chatMessages = await db
    .select()
    .from(messages)
    .where(eq(messages.chatId, chatId))
    .orderBy(asc(messages.createdAt), asc(messages.id));

  return { chat, messages: chatMessages };
}

async function addMessage(chatId, role, content, toolCalls = null) {
  const [message] = await db
    .insert(messages)
    .values({
      chatId,
      role,
      content,
      toolCalls: toolCalls && toolCalls.length ? toolCalls : null,
    })
    .returning();

  const [existingChat] = await db
    .select()
    .from(chats)
    .where(eq(chats.id, chatId))
    .limit(1);

  const updates = { updatedAt: new Date() };
  if (role === 'user' && existingChat && existingChat.title === 'New chat') {
    updates.title = deriveTitle(content);
  }

  const [updatedChat] = await db
    .update(chats)
    .set(updates)
    .where(eq(chats.id, chatId))
    .returning();

  return { message, chat: updatedChat };
}

async function deleteChat(chatId) {
  await db.delete(chats).where(eq(chats.id, chatId));
  return { deleted: true, chatId };
}

module.exports = {
  listChats,
  createChat,
  getChatWithMessages,
  addMessage,
  deleteChat,
};
