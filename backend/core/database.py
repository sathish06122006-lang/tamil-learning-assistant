from motor.motor_asyncio import AsyncIOMotorClient, AsyncIOMotorDatabase
from loguru import logger
from core.config import settings

_client: AsyncIOMotorClient = None
_db: AsyncIOMotorDatabase = None

async def connect_db():
    global _client, _db
    try:
        _client = AsyncIOMotorClient(
            settings.MONGODB_URI,
            serverSelectionTimeoutMS=30000
        )
        _db = _client[settings.DB_NAME]
        await _client.admin.command("ping")
        logger.info(f"✅ MongoDB connected: {settings.DB_NAME}")
        await _create_indexes()
    except Exception as e:
        logger.error(f"❌ MongoDB connection failed: {e}")
        raise

async def _create_indexes():
    await _db.students.create_index("email", unique=True)
    await _db.learning_history.create_index([("student_id", 1), ("timestamp", -1)])
    await _db.quizzes.create_index([("student_id", 1), ("subject", 1)])
    await _db.documents.create_index([("student_id", 1), ("upload_date", -1)])
    logger.info("✅ MongoDB indexes created")

async def close_db():
    global _client
    if _client:
        _client.close()
        logger.info("MongoDB connection closed")

def get_db() -> AsyncIOMotorDatabase:
    return _db

def students_col():
    return _db["students"]

def history_col():
    return _db["learning_history"]

def quizzes_col():
    return _db["quizzes"]

def notes_col():
    return _db["notes"]

def documents_col():
    return _db["documents"]

def teachers_col():
    return _db["teachers"]

def parents_col():
    return _db["parents"]