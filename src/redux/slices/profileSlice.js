import { createSlice, createAsyncThunk } from '@reduxjs/toolkit';
import api from '../../api/axiosInstance';
import { getApiErrorMessage } from './authSlice';

// Async thunk for fetching profile data
export const fetchProfile = createAsyncThunk(
  'profile/fetchProfile',
  async (_, { rejectWithValue }) => {
    try {
      const response = await api.get('/profile');
      return response.data;
    } catch (error) {
      return rejectWithValue(error.response?.data || 'Failed to fetch profile');
    }
  }
);

// Async thunk for updating profile with form-data
export const updateProfile = createAsyncThunk(
  'profile/updateProfile',
  async (profileData, { rejectWithValue }) => {
    try {      
      // Try using React Native's FormData first, which should work better
      const formData = new FormData();
      
      // Add text fields
      if (profileData.name) {
        formData.append('name', profileData.name);
      }
      if (profileData.phone) {
        formData.append('phone', profileData.phone);
      }
      if (profileData.bio) {
        formData.append('bio', profileData.bio);
      }
      // Optional contact fields: sent when provided (an empty string clears them)
      if (profileData.email !== undefined) {
        formData.append('email', profileData.email);
      }
      if (profileData.alternative_phone !== undefined) {
        formData.append('alternative_phone', profileData.alternative_phone);
      }
      
      // Add address fields
      if (profileData.address_label) {
        formData.append('address_label', profileData.address_label);
      }
      if (profileData.address_line) {
        formData.append('address_line', profileData.address_line);
      }
      if (profileData.city) {
        formData.append('city', profileData.city);
      }
      if (profileData.taluka) {
        formData.append('taluka', profileData.taluka);
      }
      if (profileData.district) {
        formData.append('district', profileData.district);
      }
      if (profileData.state) {
        formData.append('state', profileData.state);
      }
      if (profileData.country) {
        formData.append('country', profileData.country);
      }
      if (profileData.pincode) {
        formData.append('pincode', profileData.pincode);
      }
      
      // Add profile picture if exists
      if (profileData.profile_picture) {
        
        // Get the image URI and create a proper file object
        let imageUri = profileData.profile_picture;
        let imageType = 'image/jpeg';
        let imageName = 'profile_picture.jpg';
        
        if (typeof profileData.profile_picture === 'object' && profileData.profile_picture.uri) {
          imageUri = profileData.profile_picture.uri;
          imageType = profileData.profile_picture.type || 'image/jpeg';
          imageName = profileData.profile_picture.name || 'profile_picture.jpg';
        }
        
        // Create a file object that FormData can handle
        const imageFile = {
          uri: imageUri,
          type: imageType,
          name: imageName,
        };
        
        formData.append('profile_picture', imageFile);
      }
      
      // Make the POST request to /profile with multipart/form-data
      const response = await api.post('/profile', formData, {
        headers: {
          'Content-Type': 'multipart/form-data',
        },
      });
      
      return response.data;
    } catch (error) {
      console.error('updateProfile error:', error);
      console.error('Error response:', error.response);
      console.error('Error message:', error.message);
      console.error('Error status:', error.response?.status);
      console.error('Error statusText:', error.response?.statusText);
      
      // Log more detailed error information for validation errors
      if (error.response?.status === 422) {
        console.error('Validation error details:', error.response.data);
        console.error('Validation errors:', error.response.data.errors);
        console.error('Validation message:', error.response.data.message);
      }
      
      let errorMessage = 'Failed to update profile';
      
      // Check for network errors
      if (error.code === 'NETWORK_ERROR' || error.message?.includes('Network Error')) {
        errorMessage = 'Network error. Please check your internet connection.';
      } else if (error.response?.status === 401) {
        errorMessage = 'Authentication failed. Please login again.';
      } else if (error.response?.status === 403) {
        errorMessage = 'Access denied. You do not have permission to update profile.';
      } else if (error.response?.status === 422) {
        // Provide more specific validation error message
        if (error.response.data?.message) {
          errorMessage = `Validation error: ${error.response.data.message}`;
        } else if (error.response.data?.errors) {
          const errorDetails = Object.entries(error.response.data.errors)
            .map(([field, messages]) => `${field}: ${messages.join(', ')}`)
            .join('; ');
          errorMessage = `Validation errors: ${errorDetails}`;
        } else {
          errorMessage = 'Validation error. Please check your input.';
        }
      } else if (error.response?.status >= 500) {
        errorMessage = 'Server error. Please try again later.';
      } else if (error.response?.data?.message) {
        errorMessage = error.response.data.message;
      } else if (error.response?.data?.error) {
        errorMessage = error.response.data.error;
      } else if (error.message) {
        errorMessage = error.message;
      }
      
      return rejectWithValue(errorMessage);
    }
  }
);

// Async thunk for deleting profile
export const deleteProfile = createAsyncThunk(
  'profile/deleteProfile',
  async (_, { rejectWithValue }) => {
    try {
      const response = await api.post('/profile/delete');
      return response.data;
    } catch (error) {
      return rejectWithValue(error.response?.data || 'Failed to delete profile');
    }
  }
);

// Async thunk for updating address
export const updateAddress = createAsyncThunk(
  'profile/updateAddress',
  async (addressData, { rejectWithValue }) => {
    try {
      const response = await api.put('/address', addressData);
      return response.data;
    } catch (error) {
      return rejectWithValue(error.response?.data || 'Failed to update address');
    }
  }
);

// Async thunk for adding new address
export const addAddress = createAsyncThunk(
  'profile/addAddress',
  async (addressData, { rejectWithValue }) => {
    try {
      const response = await api.post('/addresses', addressData);
      return response.data;
    } catch (error) {
      return rejectWithValue(error.response?.data || 'Failed to add address');
    }
  }
);

// Async thunk for fetching all addresses
export const fetchAllAddresses = createAsyncThunk(
  'profile/fetchAllAddresses',
  async (_, { rejectWithValue }) => {
    try {
      const response = await api.get('/addresses');
      return response.data;
    } catch (error) {
      return rejectWithValue(error.response?.data || 'Failed to fetch addresses');
    }
  }
);

// Async thunk for changing password
export const changePassword = createAsyncThunk(
  'profile/changePassword',
  async (passwordData, { rejectWithValue }) => {
    try {
      // current_password is only needed when the account already has one
      // (accounts created with an SMS code have none and set their first password here)
      const response = await api.post('/change-password', {
        ...(passwordData.currentPassword ? { current_password: passwordData.currentPassword } : {}),
        new_password: passwordData.newPassword,
        new_password_confirmation: passwordData.confirmPassword,
      });
      return response.data;
    } catch (error) {
      // { message } so screens can show error.message ("Current password is incorrect", field errors…)
      return rejectWithValue({ message: getApiErrorMessage(error, 'Failed to change password') });
    }
  }
);

const initialState = {
  user: null,
  address: null,
  addresses: [], // Array to store multiple addresses
  profile: null,
  loading: false,
  error: null,
  updateLoading: false,
  updateError: null,
  deleteProfileLoading: false,
  deleteProfileError: null,
  changePasswordLoading: false,
  changePasswordError: null,
  addAddressLoading: false,
  addAddressError: null,
  fetchAddressesLoading: false,
  fetchAddressesError: null,
};

const profileSlice = createSlice({
  name: 'profile',
  initialState,
  reducers: {
    clearProfile: (state) => {
      state.user = null;
      state.address = null;
      state.addresses = [];
      state.error = null;
      state.updateError = null;
    },
    setProfileImage: (state, action) => {
      if (state.profile) {
        state.profile.profile_picture = action.payload;
      }
    },
    setPrimaryAddress: (state, action) => {
      state.address = action.payload;
    },
  },
  extraReducers: (builder) => {
    // Fetch Profile
    builder
      .addCase(fetchProfile.pending, (state) => {
        state.loading = true;
        state.error = null;
      })
      .addCase(fetchProfile.fulfilled, (state, action) => {
        state.loading = false;
        state.user = action.payload.data;
        state.address = action.payload.data.address;
        state.addresses = action.payload.data.addresses || [action.payload.data.address].filter(Boolean);
        // Handle case where profile data might be embedded in user object or separate
        state.profile = action.payload.data.profile || {
          profile_picture: action.payload.data.profile_picture,
          bio: action.payload.data.bio
        };
        state.error = null;
      })
      .addCase(fetchProfile.rejected, (state, action) => {
        state.loading = false;
        state.error = action.payload;
      });

    // Update Profile
    builder
      .addCase(updateProfile.pending, (state) => {
        state.updateLoading = true;
        state.updateError = null;
      })
      .addCase(updateProfile.fulfilled, (state, action) => {
        state.updateLoading = false;
        // Refresh profile data after successful update
        state.updateError = null;
      })
      .addCase(updateProfile.rejected, (state, action) => {
        state.updateLoading = false;
        state.updateError = action.payload;
      });

    // Delete Profile
    builder
      .addCase(deleteProfile.pending, (state) => {
        state.deleteProfileLoading = true;
        state.deleteProfileError = null;
      })
      .addCase(deleteProfile.fulfilled, (state, action) => {
        state.deleteProfileLoading = false;
        // Clear profile data after successful deletion
        state.user = null;
        state.address = null;
        state.addresses = [];
        state.profile = null;
        state.deleteProfileError = null;
      })
      .addCase(deleteProfile.rejected, (state, action) => {
        state.deleteProfileLoading = false;
        state.deleteProfileError = action.payload;
      });

    // Update Address
    builder
      .addCase(updateAddress.pending, (state) => {
        state.updateLoading = true;
        state.updateError = null;
      })
      .addCase(updateAddress.fulfilled, (state, action) => {
        state.updateLoading = false;
        state.address = action.payload.data;
        state.updateError = null;
      })
      .addCase(updateAddress.rejected, (state, action) => {
        state.updateLoading = false;
        state.updateError = null;
      });

    // Add Address
    builder
      .addCase(addAddress.pending, (state) => {
        state.addAddressLoading = true;
        state.addAddressError = null;
      })
      .addCase(addAddress.fulfilled, (state, action) => {
        state.addAddressLoading = false;
        // Add the new address to the addresses array
        if (action.payload.data) {
          state.addresses.push(action.payload.data);
          // If this is the first address, set it as the primary address
          if (state.addresses.length === 1) {
            state.address = action.payload.data;
          }
        }
        state.addAddressError = null;
      })
      .addCase(addAddress.rejected, (state, action) => {
        state.addAddressLoading = false;
        state.addAddressError = action.payload;
      });

    // Change Password
    builder
      .addCase(changePassword.pending, (state) => {
        state.changePasswordLoading = true;
        state.changePasswordError = null;
      })
      .addCase(changePassword.fulfilled, (state, action) => {
        state.changePasswordLoading = false;
        state.changePasswordError = null;
      })
      .addCase(changePassword.rejected, (state, action) => {
        state.changePasswordLoading = false;
        state.changePasswordError = action.payload;
      });

    // Fetch All Addresses
    builder
      .addCase(fetchAllAddresses.pending, (state) => {
        state.fetchAddressesLoading = true;
        state.fetchAddressesError = null;
      })
      .addCase(fetchAllAddresses.fulfilled, (state, action) => {
        state.fetchAddressesLoading = false;
        state.addresses = action.payload.data || [];
        state.fetchAddressesError = null;
      })
      .addCase(fetchAllAddresses.rejected, (state, action) => {
        state.fetchAddressesLoading = false;
        state.fetchAddressesError = action.payload;
      });
  },
});

export const { clearProfile, setProfileImage, setPrimaryAddress } = profileSlice.actions;
export default profileSlice.reducer;