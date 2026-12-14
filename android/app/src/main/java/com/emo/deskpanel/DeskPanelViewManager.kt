package com.emo.deskpanel

import android.widget.FrameLayout
import com.facebook.react.uimanager.SimpleViewManager
import com.facebook.react.uimanager.ThemedReactContext

/**
 * React Native ViewManager that hosts the PhoneBox/EMO WebView panel inside a FrameLayout.
 * Switching between EMO Companion mode and Desk Panel mode reuses the same live WebView
 * owned by [DeskPanelHost].
 */
class DeskPanelViewManager : SimpleViewManager<FrameLayout>() {

    override fun getName(): String = "DeskPanelView"

    override fun createViewInstance(reactContext: ThemedReactContext): FrameLayout {
        return FrameLayout(reactContext).also { container ->
            DeskPanelHost.currentHost?.attachToContainer(container)
        }
    }

    override fun onDropViewInstance(view: FrameLayout) {
        DeskPanelHost.currentHost?.detachFromContainer(view)
        super.onDropViewInstance(view)
    }
}
