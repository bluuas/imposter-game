import type { Room, RoomPlayer } from "./types";
import {
  getRoom as _getRoom,
  saveRoom as _saveRoom,
  createRoom as _createRoom,
  updateRoom as _updateRoom,
  addWordSecret as _addWordSecret,
  removeWordSecret as _removeWordSecret,
  getWordSecrets as _getWordSecrets,
  getUsedWords as _getUsedWords,
  addUsedWord as _addUsedWord,
} from "./roomStoreMemory";

export const getRoom = _getRoom;
export const saveRoom = _saveRoom;
export const createRoom = _createRoom;
export const updateRoom = _updateRoom;
export const addWordSecret = _addWordSecret;
export const removeWordSecret = _removeWordSecret;
export const getWordSecrets = _getWordSecrets;
export const getUsedWords = _getUsedWords;
export const addUsedWord = _addUsedWord;
export { getRecent, setRecent, getRoundLog, addRoundLog, closeRoundLog } from "./roomStoreMemory";
