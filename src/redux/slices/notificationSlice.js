import { createSlice, createAsyncThunk } from '@reduxjs/toolkit';
import firebaseMessagingService from '../../services/firebaseMessaging';
import api from '../../api/axiosInstance';
import { getApiErrorMessage } from './authSlice';

// Redux has the token before AsyncStorage does (axios reads it from there), so send it explicitly
const authConfig = getState => {
  const token = getState().auth?.token;
  return token ? { headers: { Authorization: `Bearer ${token}` } } : {};
};

// Ask permission, get the FCM token and register it for the logged-in user.
export const registerDeviceToken = createAsyncThunk(
  'notification/registerDeviceToken',
  async (_, { getState, rejectWithValue }) => {
    try {
      const permissionGranted = await firebaseMessagingService.requestPermission();
      const token = await firebaseMessagingService.getToken();
      if (token) {
        await firebaseMessagingService.registerToken(token, authConfig(getState));
      }
      return { token, permissionGranted };
    } catch (error) {
      return rejectWithValue(getApiErrorMessage(error, 'Could not register for notifications'));
    }
  },
);

// Re-register when Firebase issues a new token (onTokenRefresh)
export const updateDeviceToken = createAsyncThunk(
  'notification/updateDeviceToken',
  async (token, { getState, rejectWithValue }) => {
    try {
      await firebaseMessagingService.registerToken(token, authConfig(getState));
      return token;
    } catch (error) {
      return rejectWithValue(getApiErrorMessage(error));
    }
  },
);

// DELETE /device-token: stop pushes on this phone
export const removeDeviceToken = createAsyncThunk(
  'notification/removeDeviceToken',
  async (_, { getState, rejectWithValue }) => {
    try {
      const token = getState().notification.fcmToken || (await firebaseMessagingService.getStoredToken());
      await firebaseMessagingService.unregisterToken(token);
      return true;
    } catch (error) {
      return rejectWithValue(getApiErrorMessage(error));
    }
  },
);

// GET /notifications. params: { category: 'all'|'updates'|'news', unread, page, per_page }
export const fetchNotifications = createAsyncThunk(
  'notification/fetchNotifications',
  async ({ category = 'all', unread, page = 1, per_page = 20 } = {}, { rejectWithValue }) => {
    try {
      const params = { category, page, per_page };
      if (unread) params.unread = 1;
      const response = await api.get('notifications', { params });
      return { ...response.data?.data, category, page };
    } catch (error) {
      return rejectWithValue(getApiErrorMessage(error, 'Could not load notifications'));
    }
  },
);

// GET /notifications/unread-count
export const fetchUnreadCount = createAsyncThunk(
  'notification/fetchUnreadCount',
  async (_, { getState, rejectWithValue }) => {
    try {
      const response = await api.get('notifications/unread-count', authConfig(getState));
      return response.data?.data;
    } catch (error) {
      return rejectWithValue(getApiErrorMessage(error));
    }
  },
);

// POST /notifications/{id}/read
export const markNotificationAsRead = createAsyncThunk(
  'notification/markNotificationAsRead',
  async (notificationId, { rejectWithValue }) => {
    try {
      const response = await api.post(`notifications/${notificationId}/read`);
      return { notificationId, unread_count: response.data?.data?.unread_count };
    } catch (error) {
      return rejectWithValue(getApiErrorMessage(error));
    }
  },
);

// POST /notifications/read-all
export const markAllNotificationsAsRead = createAsyncThunk(
  'notification/markAllNotificationsAsRead',
  async (category = 'all', { rejectWithValue }) => {
    try {
      const response = await api.post('notifications/read-all', { category });
      return { category, unread_count: response.data?.data?.unread_count };
    } catch (error) {
      return rejectWithValue(getApiErrorMessage(error));
    }
  },
);

const initialState = {
  fcmToken: null,
  isInitialized: false,
  permissionGranted: false,
  notifications: [],
  category: 'all',
  pagination: { current_page: 1, last_page: 1, per_page: 20, total: 0 },
  unreadCount: 0,
  updatesUnread: 0,
  newsUnread: 0,
  notificationsLoading: false,
  loadingMore: false,
  notificationsError: null,
  markAllAsReadLoading: false,
};

const notificationSlice = createSlice({
  name: 'notification',
  initialState,
  reducers: {
    setFCMToken: (state, action) => {
      state.fcmToken = action.payload;
    },
    clearNotificationsError: state => {
      state.notificationsError = null;
    },
    // Local notification (e.g. OTP shown on the delivery screen)
    addNotification: (state, action) => {
      const n = action.payload;
      const read = n.read ?? !!n.is_read;
      state.notifications.unshift({ data: {}, ...n, read });
      if (!read) state.unreadCount += 1;
    },
  },
  extraReducers: builder => {
    builder
      .addCase(registerDeviceToken.fulfilled, (state, action) => {
        state.isInitialized = true;
        state.fcmToken = action.payload.token;
        state.permissionGranted = action.payload.permissionGranted;
      })
      .addCase(updateDeviceToken.fulfilled, (state, action) => {
        state.fcmToken = action.payload;
      })

      .addCase(fetchNotifications.pending, (state, action) => {
        const page = action.meta.arg?.page || 1;
        if (page > 1) state.loadingMore = true;
        else state.notificationsLoading = true;
        state.notificationsError = null;
      })
      .addCase(fetchNotifications.fulfilled, (state, action) => {
        const { notifications = [], pagination, unread_count, category, page } = action.payload;
        state.notificationsLoading = false;
        state.loadingMore = false;
        state.category = category;
        if (page > 1) {
          const ids = new Set(state.notifications.map(n => n.id));
          state.notifications.push(...notifications.filter(n => !ids.has(n.id)));
        } else {
          state.notifications = notifications;
        }
        if (pagination) state.pagination = pagination;
        // unread_count is for the requested category; only trust it as the total for "all"
        if (category === 'all' && typeof unread_count === 'number') state.unreadCount = unread_count;
      })
      .addCase(fetchNotifications.rejected, (state, action) => {
        state.notificationsLoading = false;
        state.loadingMore = false;
        state.notificationsError = action.payload;
      })

      .addCase(fetchUnreadCount.fulfilled, (state, action) => {
        state.unreadCount = action.payload?.unread_count ?? state.unreadCount;
        state.updatesUnread = action.payload?.updates ?? state.updatesUnread;
        state.newsUnread = action.payload?.news ?? state.newsUnread;
      })

      // Optimistic: mark locally right away
      .addCase(markNotificationAsRead.pending, (state, action) => {
        const n = state.notifications.find(x => x.id === action.meta.arg);
        if (n && !n.read) {
          n.read = true;
          n.read_at = new Date().toISOString();
          state.unreadCount = Math.max(0, state.unreadCount - 1);
        }
      })
      .addCase(markNotificationAsRead.fulfilled, (state, action) => {
        if (typeof action.payload.unread_count === 'number') {
          state.unreadCount = action.payload.unread_count;
        }
      })

      .addCase(markAllNotificationsAsRead.pending, state => {
        state.markAllAsReadLoading = true;
      })
      .addCase(markAllNotificationsAsRead.fulfilled, (state, action) => {
        const { category, unread_count } = action.payload;
        state.markAllAsReadLoading = false;
        const now = new Date().toISOString();
        // The loaded list holds only state.category, so 'all' or the same tab covers it
        if (category === 'all' || category === state.category) {
          state.notifications.forEach(n => {
            if (!n.read) {
              n.read = true;
              n.read_at = now;
            }
          });
        }
        if (category === 'all' || category === 'updates') state.updatesUnread = 0;
        if (category === 'all' || category === 'news') state.newsUnread = 0;
        if (typeof unread_count === 'number') state.unreadCount = unread_count;
      })
      .addCase(markAllNotificationsAsRead.rejected, (state, action) => {
        state.markAllAsReadLoading = false;
        state.notificationsError = action.payload;
      });
  },
});

export const { setFCMToken, clearNotificationsError, addNotification } = notificationSlice.actions;

export default notificationSlice.reducer;
