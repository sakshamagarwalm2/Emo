package com.emo

import android.content.Intent
import android.content.res.Configuration
import android.os.Bundle
import android.view.KeyEvent
import android.view.MotionEvent
import com.emo.deskpanel.DeskPanelHost
import com.facebook.react.ReactActivity
import com.facebook.react.ReactActivityDelegate
import com.facebook.react.defaults.DefaultNewArchitectureEntryPoint
import com.facebook.react.defaults.DefaultReactActivityDelegate

class MainActivity : ReactActivity() {

    private var deskPanelHost: DeskPanelHost? = null

    override fun getMainComponentName(): String = "EMO"

    override fun createReactActivityDelegate(): ReactActivityDelegate {
        return DefaultReactActivityDelegate(
            this,
            mainComponentName,
            DefaultNewArchitectureEntryPoint.fabricEnabled
        )
    }

    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        deskPanelHost = DeskPanelHost.create(this).also { it.onCreate(savedInstanceState) }
    }

    override fun onNewIntent(intent: Intent) {
        super.onNewIntent(intent)
        setIntent(intent)
        deskPanelHost?.onNewIntent(intent)
    }

    override fun onResume() {
        super.onResume()
        deskPanelHost?.onResume()
    }

    override fun onPause() {
        deskPanelHost?.onPause()
        super.onPause()
    }

    override fun onDestroy() {
        deskPanelHost?.onDestroy()
        deskPanelHost = null
        super.onDestroy()
    }

    override fun onConfigurationChanged(newConfig: Configuration) {
        super.onConfigurationChanged(newConfig)
        deskPanelHost?.onConfigurationChanged(newConfig)
    }

    override fun onWindowFocusChanged(hasFocus: Boolean) {
        super.onWindowFocusChanged(hasFocus)
        deskPanelHost?.onWindowFocusChanged(hasFocus)
    }

    override fun onRequestPermissionsResult(requestCode: Int, permissions: Array<String>, grantResults: IntArray) {
        super.onRequestPermissionsResult(requestCode, permissions, grantResults)
        deskPanelHost?.onRequestPermissionsResult(requestCode, permissions, grantResults)
    }

    override fun onActivityResult(requestCode: Int, resultCode: Int, data: Intent?) {
        super.onActivityResult(requestCode, resultCode, data)
        com.emo.deskpanel.DeskPanelModule.handleActivityResult(this, requestCode, resultCode, data)
    }

    override fun dispatchTouchEvent(ev: MotionEvent): Boolean {
        val host = deskPanelHost ?: return super.dispatchTouchEvent(ev)
        return host.dispatchTouchEvent(ev) { super.dispatchTouchEvent(it) }
    }

    override fun dispatchGenericMotionEvent(ev: MotionEvent): Boolean {
        val host = deskPanelHost ?: return super.dispatchGenericMotionEvent(ev)
        return host.dispatchGenericMotionEvent(
            ev,
            { super.dispatchGenericMotionEvent(it) },
            { super.dispatchTouchEvent(it) }
        )
    }

    override fun dispatchKeyEvent(event: KeyEvent): Boolean {
        if (deskPanelHost?.dispatchKeyEvent(event) == true) return true
        return super.dispatchKeyEvent(event)
    }
}
