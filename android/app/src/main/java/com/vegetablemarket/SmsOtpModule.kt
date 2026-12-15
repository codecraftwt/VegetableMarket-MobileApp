package com.vegetablemarket

import android.app.Activity
import android.content.BroadcastReceiver
import android.content.Context
import android.content.Intent
import android.content.IntentFilter
import android.os.Build
import androidx.core.content.ContextCompat
import com.facebook.react.bridge.BaseActivityEventListener
import com.facebook.react.bridge.ReactApplicationContext
import com.facebook.react.bridge.ReactContextBaseJavaModule
import com.facebook.react.bridge.ReactMethod
import com.facebook.react.modules.core.DeviceEventManagerModule
import com.google.android.gms.auth.api.phone.SmsRetriever
import com.google.android.gms.common.api.CommonStatusCodes
import com.google.android.gms.common.api.Status

/**
 * SMS User Consent API: after start(), the next SMS containing a code (within 5 min) triggers a
 * system "Allow app to read this message?" sheet. On Allow, the SMS text is emitted to JS as
 * "SmsOtpReceived". No SMS permission and no backend/message-format change needed.
 */
class SmsOtpModule(private val reactContext: ReactApplicationContext) :
    ReactContextBaseJavaModule(reactContext) {

  private var receiver: BroadcastReceiver? = null

  private val activityListener = object : BaseActivityEventListener() {
    override fun onActivityResult(activity: Activity, requestCode: Int, resultCode: Int, data: Intent?) {
      if (requestCode != CONSENT_REQUEST) return
      if (resultCode == Activity.RESULT_OK) {
        data?.getStringExtra(SmsRetriever.EXTRA_SMS_MESSAGE)?.let { emit(it) }
      }
    }
  }

  init {
    reactContext.addActivityEventListener(activityListener)
  }

  override fun getName() = "SmsOtp"

  @ReactMethod
  fun start() {
    stop()
    SmsRetriever.getClient(reactContext).startSmsUserConsent(null)

    val r = object : BroadcastReceiver() {
      override fun onReceive(context: Context, intent: Intent) {
        if (intent.action != SmsRetriever.SMS_RETRIEVED_ACTION) return
        val extras = intent.extras ?: return
        val status = getParcelable(extras, SmsRetriever.EXTRA_STATUS, Status::class.java) ?: return
        if (status.statusCode != CommonStatusCodes.SUCCESS) return
        val consent = getParcelable(extras, SmsRetriever.EXTRA_CONSENT_INTENT, Intent::class.java) ?: return
        // Only launch the genuine Play services consent screen (guards against intent redirection).
        val target = consent.resolveActivity(reactContext.packageManager) ?: return
        if (target.packageName != "com.google.android.gms") return
        try {
          reactContext.currentActivity?.startActivityForResult(consent, CONSENT_REQUEST)
        } catch (_: Exception) {}
      }
    }
    ContextCompat.registerReceiver(
        reactContext,
        r,
        IntentFilter(SmsRetriever.SMS_RETRIEVED_ACTION),
        SmsRetriever.SEND_PERMISSION,
        null,
        ContextCompat.RECEIVER_EXPORTED,
    )
    receiver = r
  }

  @ReactMethod
  fun stop() {
    receiver?.let {
      try { reactContext.unregisterReceiver(it) } catch (_: Exception) {}
    }
    receiver = null
  }

  override fun invalidate() {
    stop()
    reactContext.removeActivityEventListener(activityListener)
    super.invalidate()
  }

  private fun emit(message: String) {
    reactContext
        .getJSModule(DeviceEventManagerModule.RCTDeviceEventEmitter::class.java)
        .emit("SmsOtpReceived", message)
  }

  @Suppress("DEPRECATION")
  private fun <T : android.os.Parcelable> getParcelable(b: android.os.Bundle, key: String, cls: Class<T>): T? =
      if (Build.VERSION.SDK_INT >= 33) b.getParcelable(key, cls) else b.getParcelable(key)

  companion object {
    private const val CONSENT_REQUEST = 2468
  }
}
