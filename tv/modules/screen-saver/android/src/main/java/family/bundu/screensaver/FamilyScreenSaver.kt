package family.bundu.screensaver

import android.annotation.SuppressLint
import android.graphics.Color
import android.service.dreams.DreamService
import android.view.Gravity
import android.view.View
import android.view.ViewGroup.LayoutParams.MATCH_PARENT
import android.view.ViewGroup.LayoutParams.WRAP_CONTENT
import android.webkit.RenderProcessGoneDetail
import android.webkit.WebResourceError
import android.webkit.WebResourceRequest
import android.webkit.WebResourceResponse
import android.webkit.WebView
import android.webkit.WebViewClient
import android.widget.FrameLayout
import android.widget.TextClock

private const val PAGE = "https://home.bundu.family/screensaver"
private const val BACKGROUND = "#1a0a2e" // tv/src/colors.ts
private const val MOVE_CLOCK_MS = 60_000L

/**
 * The family's screen saver in the TV's own list, for TVs that let people
 * choose one. It shows the site's screen saver with the app's sign-in. Until
 * that has loaded, and on a TV that is offline or signed out, it shows a clock.
 */
class FamilyScreenSaver : DreamService() {
  private var web: WebView? = null
  private lateinit var root: FrameLayout
  private lateinit var clock: TextClock

  private val moveClock = object : Runnable {
    override fun run() {
      // Never still for long, so that it can't mark the screen.
      clock.translationX = (-0.3f + Math.random().toFloat() * 0.6f) * root.width
      clock.translationY = (-0.3f + Math.random().toFloat() * 0.6f) * root.height
      root.postDelayed(this, MOVE_CLOCK_MS)
    }
  }

  override fun onAttachedToWindow() {
    super.onAttachedToWindow()
    // Any button on the remote then ends it.
    isInteractive = false
    isFullscreen = true

    clock = TextClock(this).apply {
      textSize = 64f
      setTextColor(Color.WHITE)
    }
    root = FrameLayout(this).apply {
      setBackgroundColor(Color.parseColor(BACKGROUND))
      addView(
        clock,
        FrameLayout.LayoutParams(WRAP_CONTENT, WRAP_CONTENT, Gravity.CENTER),
      )
    }
    setContentView(root)
    root.postDelayed(moveClock, MOVE_CLOCK_MS)
    showPage()
  }

  override fun onDetachedFromWindow() {
    root.removeCallbacks(moveClock)
    removePage()
    super.onDetachedFromWindow()
  }

  @SuppressLint("SetJavaScriptEnabled")
  private fun showPage() {
    val page = WebView(this).apply {
      visibility = View.INVISIBLE
      setBackgroundColor(Color.parseColor(BACKGROUND))
      settings.javaScriptEnabled = true
      settings.domStorageEnabled = true
      settings.allowFileAccess = false
      webViewClient = PageClient()
    }
    web = page
    root.addView(page, FrameLayout.LayoutParams(MATCH_PARENT, MATCH_PARENT))
    page.loadUrl(PAGE)
  }

  private fun removePage() {
    web?.let {
      root.removeView(it)
      it.destroy()
    }
    web = null
  }

  private inner class PageClient : WebViewClient() {
    private var failed = false

    // Only a TV that isn't signed in gets sent elsewhere: to a sign-in code,
    // which is no use on a screen saver.
    override fun shouldOverrideUrlLoading(view: WebView, request: WebResourceRequest) = true

    override fun onReceivedError(
      view: WebView,
      request: WebResourceRequest,
      error: WebResourceError,
    ) {
      if (request.isForMainFrame) failed = true
    }

    override fun onReceivedHttpError(
      view: WebView,
      request: WebResourceRequest,
      response: WebResourceResponse,
    ) {
      if (request.isForMainFrame) failed = true
    }

    override fun onPageFinished(view: WebView, url: String) {
      if (!failed && url == PAGE) view.visibility = View.VISIBLE
    }

    override fun onRenderProcessGone(view: WebView, detail: RenderProcessGoneDetail): Boolean {
      removePage()
      return true
    }
  }
}
