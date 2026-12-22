package cd.albertka.videos

import android.os.Bundle
import android.view.View
import android.net.Uri
import android.webkit.WebChromeClient
import android.webkit.WebView
import android.webkit.WebViewClient
import android.webkit.WebSettings
import androidx.activity.ComponentActivity
import androidx.activity.compose.BackHandler
import androidx.activity.compose.rememberLauncherForActivityResult
import androidx.activity.result.contract.ActivityResultContracts
import androidx.activity.compose.setContent
import androidx.compose.foundation.background
import androidx.compose.foundation.layout.*
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.itemsIndexed
import androidx.compose.foundation.lazy.rememberLazyListState
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.text.BasicTextField
import androidx.compose.material3.*
import androidx.compose.runtime.rememberCoroutineScope
import kotlinx.coroutines.launch
import androidx.compose.runtime.*
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.dp
import androidx.compose.ui.viewinterop.AndroidView
import androidx.media3.common.MediaItem
import androidx.media3.common.Player
import androidx.media3.exoplayer.ExoPlayer
import androidx.media3.exoplayer.DefaultRenderersFactory
import io.github.jan.supabase.createSupabaseClient
import io.github.jan.supabase.auth.Auth
import io.github.jan.supabase.auth.auth
import io.github.jan.supabase.auth.signInAnonymously
import io.github.jan.supabase.functions.Functions
import io.github.jan.supabase.functions.functions
import io.ktor.client.call.body
import kotlinx.coroutines.delay
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.withContext
import kotlinx.serialization.Serializable
import kotlinx.serialization.json.buildJsonObject
import kotlinx.serialization.json.put

private const val PROJECT_URL = "https://gvuvtsbnxoqmbvjpfrjo.supabase.co"
private const val PUBLISHABLE_KEY = "sb_publishable_D7LXRc7ILYmo3U1bxn74cg_51L0qcG8"
private const val VIDEO_BUCKET_URL = "$PROJECT_URL/storage/v1/object/public/albertka-videos/"
private const val PAGE_SIZE = 3

private val supabase = createSupabaseClient(PROJECT_URL, PUBLISHABLE_KEY) {
    install(Auth)
    install(Functions)
}

@Serializable
data class FeedResponse(
    val ok: Boolean = false,
    val videos: List<VideoItem> = emptyList(),
    val error: String? = null,
    val count: Int? = null,
    val offset: Int? = null,
    val limit: Int? = null
)


@Serializable
data class FeedComment(val nom_auteur: String = "Visiteur", val contenu: String = "", val created_at: String = "")

@Serializable
data class FeedActionResponse(
    val ok: Boolean = false,
    val error: String? = null,
    val liked: Boolean? = null,
    val likes: Int? = null,
    val comments: List<FeedComment> = emptyList(),
    val views: Int? = null,
    val counted: Boolean? = null
)

@Serializable
data class CommentPostResponse(
    val ok: Boolean = false,
    val error: String? = null,
    val comments: Int? = null
)

@Serializable
data class CreatorItem(
    val id: String,
    val nom_affiche: String,
    val avatar_url: String? = null,
    val bio: String? = null
)

@Serializable
data class CreatorLookupResponse(
    val ok: Boolean = false,
    val error: String? = null,
    val profiles: List<CreatorItem> = emptyList()
)

@Serializable
data class VideoItem(
    val id: String,
    val titre: String? = null,
    val description: String? = null,
    val fichier_path: String,
    val vues: Int? = 0,
    val nom_createur: String? = null,
    val createur_id: String? = null,
    val created_at: String? = null
) {
    val streamUrl: String get() = VIDEO_BUCKET_URL + fichier_path
    val isPhoto: Boolean get() = fichier_path.substringBefore("?").lowercase().let { it.endsWith(".jpg") || it.endsWith(".jpeg") || it.endsWith(".png") || it.endsWith(".webp") }
}

class MainActivity : ComponentActivity() {
    @Suppress("DEPRECATION")
    private fun applyImmersiveViewing() {
        window.decorView.systemUiVisibility = (
            View.SYSTEM_UI_FLAG_IMMERSIVE_STICKY or
            View.SYSTEM_UI_FLAG_FULLSCREEN or
            View.SYSTEM_UI_FLAG_HIDE_NAVIGATION or
            View.SYSTEM_UI_FLAG_LAYOUT_STABLE or
            View.SYSTEM_UI_FLAG_LAYOUT_FULLSCREEN or
            View.SYSTEM_UI_FLAG_LAYOUT_HIDE_NAVIGATION
        )
    }

    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        window.statusBarColor = android.graphics.Color.BLACK
        window.navigationBarColor = android.graphics.Color.BLACK
        applyImmersiveViewing()
        setContent { AlbertKaScreen() }
    }

    override fun onWindowFocusChanged(hasFocus: Boolean) {
        super.onWindowFocusChanged(hasFocus)
        if (hasFocus) applyImmersiveViewing()
    }
}

@Composable
private fun AlbertKaScreen() {
    val context = LocalContext.current
    var videos by remember { mutableStateOf<List<VideoItem>>(emptyList()) }
    var message by remember { mutableStateOf("Connexion à Supabase…") }
    var loading by remember { mutableStateOf(true) }
    var loadingMore by remember { mutableStateOf(false) }
    var hasMore by remember { mutableStateOf(true) }
    var searchText by remember { mutableStateOf("") }
    var searchMode by remember { mutableStateOf(false) }
    var profilesMode by remember { mutableStateOf(false) }
    var profiles by remember { mutableStateOf<List<CreatorItem>>(emptyList()) }
    var profileMessage by remember { mutableStateOf("") }
    var requestKey by remember { mutableIntStateOf(0) }
    var fullAppMode by remember { mutableStateOf(true) }
    var showNativeSplash by remember { mutableStateOf(false) }
    var webPageReady by remember { mutableStateOf(false) }

    // Le fil natif est l'écran principal : masquer la présentation dès
    // que le premier chargement Supabase finit, avec une limite anti-écran noir.
    LaunchedEffect(loading) {
        if (!loading) {
            showNativeSplash = false
        } else {
            delay(25_000)
            showNativeSplash = false
        }
    }
    val scope = rememberCoroutineScope()
    val listState = rememberLazyListState()

    suspend fun loadPage(reset: Boolean, query: String? = null) {
        if (reset) { loading = true; hasMore = true } else loadingMore = true
        try {
            withContext(Dispatchers.IO) {
                if (supabase.auth.currentSessionOrNull() == null) supabase.auth.signInAnonymously()
            }
            val offset = if (reset) 0 else videos.size
            val response = withContext(Dispatchers.IO) {
                supabase.functions.invoke("albertka-feed", body = buildJsonObject {
                    if (!query.isNullOrBlank()) {
                        put("action", "search")
                        put("query", query)
                    } else {
                        put("action", "feed")
                        put("offset", offset)
                        put("limit", PAGE_SIZE)
                    }
                })
            }
            val result = response.body<FeedResponse>()
            if (!result.ok && result.error != null) error(result.error)
            val incoming = result.videos
            videos = if (reset) incoming else {
                val existing = videos.mapTo(mutableSetOf()) { it.id }
                videos + incoming.filterNot { it.id in existing }
            }
            hasMore = query.isNullOrBlank() && incoming.size == PAGE_SIZE
            message = if (videos.isEmpty()) "Aucune vidéo disponible pour le moment." else ""
        } catch (_: Exception) {
            message = "Chargement impossible. Vérifiez la connexion puis réessayez."
            if (reset) videos = emptyList()
        } finally {
            loading = false
            loadingMore = false
        }
    }

    LaunchedEffect(requestKey, fullAppMode) {
        if (!fullAppMode) {
            loadPage(true, if (searchMode) searchText.trim().takeIf { it.length >= 2 } else null)
        }
    }

    MaterialTheme(colorScheme = darkColorScheme(
        primary = Color(0xFFFFC928),
        background = Color(0xFF080D1B),
        surface = Color(0xFF111A2D)
    )) {
        Box(Modifier.fillMaxSize()) {
        Column(Modifier.fillMaxSize().background(Color(0xFF080D1B))) {
            if (!fullAppMode) Row(
                Modifier.fillMaxWidth().background(Color(0xFF10192B)).padding(horizontal = 16.dp, vertical = 10.dp),
                verticalAlignment = Alignment.CenterVertically
            ) {
                Text("AK", color = Color(0xFFFFC928), style = MaterialTheme.typography.headlineMedium, fontWeight = FontWeight.Black)
                Spacer(Modifier.width(10.dp))
                Column {
                    Text("ALBERT-KA", color = Color.White, fontWeight = FontWeight.Bold)
                    Text("Application des vidéos", color = Color.LightGray, style = MaterialTheme.typography.labelSmall)
                }
                Spacer(Modifier.weight(1f))
                TextButton(onClick = { fullAppMode = !fullAppMode }) {
                    Text(if (fullAppMode) "Fil natif" else "Toutes fonctions", color = Color(0xFFFFD34E))
                }
            }
            if (fullAppMode) {
                CompleteWebExperience(
                    onBack = { (context as? ComponentActivity)?.finish() },
                    onPageReady = { webPageReady = true }
                )
            } else {
            Row(Modifier.fillMaxWidth().padding(10.dp), verticalAlignment = Alignment.CenterVertically) {
                BasicTextField(
                    value = searchText, onValueChange = { searchText = it }, singleLine = true,
                    textStyle = MaterialTheme.typography.bodyMedium.copy(color = Color.White),
                    modifier = Modifier.weight(1f).background(Color(0xFF17233A), RoundedCornerShape(10.dp)).padding(12.dp),
                    decorationBox = { inner ->
                        if (searchText.isEmpty()) Text("Rechercher une vidéo ou un créateur…", color = Color.LightGray)
                        inner()
                    }
                )
                Spacer(Modifier.width(6.dp))
                Button(onClick = {
                    if (searchText.trim().length >= 2) { searchMode = true; requestKey++ }
                }, colors = ButtonDefaults.buttonColors(containerColor = Color(0xFFFFC928), contentColor = Color.Black)) {
                    Text("OK")
                }
                TextButton(onClick = {
                    if (searchText.trim().length >= 2) {
                        scope.launch {
                            profilesMode = true
                            profileMessage = "Recherche des profils…"
                            try {
                                withContext(Dispatchers.IO) {
                                    if (supabase.auth.currentSessionOrNull() == null) supabase.auth.signInAnonymously()
                                }
                                val response = withContext(Dispatchers.IO) {
                                    supabase.functions.invoke("albertka-creator-space", body = buildJsonObject {
                                        put("action", "lookup_profiles")
                                        put("method", "name")
                                        put("name", searchText.trim())
                                    })
                                }
                                val result = response.body<CreatorLookupResponse>()
                                profiles = result.profiles
                                profileMessage = result.error ?: if (profiles.isEmpty()) "Aucun profil trouvé." else ""
                            } catch (_: Exception) { profileMessage = "Recherche des profils impossible." }
                        }
                    }
                }) { Text("Profils", color = Color.White) }
                if (searchMode || profilesMode) TextButton(onClick = {
                    searchMode = false; profilesMode = false; searchText = ""; profiles = emptyList(); requestKey++
                }) { Text("Fil", color = Color.White) }
            }
            when {
                profilesMode -> {
                    if (profiles.isEmpty()) {
                        Box(Modifier.fillMaxSize().padding(20.dp), contentAlignment = Alignment.Center) {
                            Text(profileMessage, color = Color.White)
                        }
                    } else {
                        LazyColumn(Modifier.fillMaxSize(), contentPadding = PaddingValues(12.dp)) {
                            itemsIndexed(profiles, key = { _, p -> p.id }) { _, profile ->
                                Card(
                                    modifier = Modifier.fillMaxWidth().padding(vertical = 5.dp),
                                    colors = CardDefaults.cardColors(containerColor = Color(0xFF17233A)),
                                    onClick = {
                                        profilesMode = false
                                        searchMode = true
                                        searchText = profile.nom_affiche
                                        requestKey++
                                    }
                                ) {
                                    Column(Modifier.padding(14.dp)) {
                                        Text(profile.nom_affiche, color = Color.White, fontWeight = FontWeight.Bold)
                                        if (!profile.bio.isNullOrBlank()) Text(profile.bio, color = Color.LightGray)
                                        Text("Voir les vidéos de ce profil", color = Color(0xFFFFD34E), style = MaterialTheme.typography.labelSmall)
                                    }
                                }
                            }
                        }
                    }
                }
                loading -> Box(Modifier.fillMaxSize(), contentAlignment = Alignment.Center) {
                    CircularProgressIndicator(color = Color(0xFFFFC928))
                }
                videos.isEmpty() -> Column(
                    Modifier.fillMaxSize().padding(24.dp),
                    verticalArrangement = Arrangement.Center,
                    horizontalAlignment = Alignment.CenterHorizontally
                ) {
                    Text(message.ifBlank { "Aucun résultat." }, color = Color.White)
                    Spacer(Modifier.height(12.dp))
                    Button(onClick = { requestKey++ }) { Text("Réessayer") }
                }
                else -> {
                    LazyColumn(
                        state = listState, modifier = Modifier.fillMaxSize(),
                        contentPadding = PaddingValues(bottom = 24.dp, top = 4.dp),
                        verticalArrangement = Arrangement.spacedBy(12.dp)
                    ) {
                        itemsIndexed(videos, key = { _, video -> video.id }) { index, video ->
                            NativeVideoCard(video, autoplay = index == listState.firstVisibleItemIndex)
                        }
                        if (loadingMore) item {
                            Box(Modifier.fillMaxWidth().padding(16.dp), contentAlignment = Alignment.Center) {
                                CircularProgressIndicator(color = Color(0xFFFFC928))
                            }
                        }
                        if (!hasMore && !searchMode) item {
                            Text("Fin des vidéos disponibles.", color = Color.LightGray, modifier = Modifier.padding(18.dp))
                        }
                    }
                    LaunchedEffect(listState, videos.size, loading, loadingMore, searchMode) {
                        snapshotFlow { listState.layoutInfo.visibleItemsInfo.lastOrNull()?.index ?: 0 }
                            .collect { last ->
                                if (!loading && !loadingMore && hasMore && !searchMode &&
                                    videos.isNotEmpty() && last >= videos.size - 2) {
                                    loadPage(false)
                                }
                            }
                    }
                }
            }
            }
        }
        if (showNativeSplash) {
            Box(
                Modifier.fillMaxSize().background(Color(0xFF070B16)),
                contentAlignment = Alignment.Center
            ) {
                Column(
                    horizontalAlignment = Alignment.CenterHorizontally,
                    verticalArrangement = Arrangement.Center
                ) {
                    Box(
                        Modifier.size(112.dp).background(Color(0xFFFFC928), RoundedCornerShape(30.dp)),
                        contentAlignment = Alignment.Center
                    ) {
                        Text("AK", color = Color(0xFF080D1B), style = MaterialTheme.typography.displayLarge, fontWeight = FontWeight.Black)
                    }
                    Spacer(Modifier.height(22.dp))
                    Text("ALBERT-KA", color = Color.White, style = MaterialTheme.typography.headlineMedium, fontWeight = FontWeight.Black)
                    Text("APPLICATION DES VIDÉOS", color = Color(0xFFFFD34E), style = MaterialTheme.typography.labelLarge)
                    Spacer(Modifier.height(28.dp))
                    CircularProgressIndicator(color = Color(0xFFFFC928), strokeWidth = 3.dp)
                    Spacer(Modifier.height(12.dp))
                    Text("Préparation de votre fil vidéo…", color = Color.LightGray, style = MaterialTheme.typography.bodySmall)
                }
            }
        }
        }
    }
}

@Composable
private fun CompleteWebExperience(onBack: () -> Unit, onPageReady: () -> Unit) {
    var fileCallback by remember { mutableStateOf<android.webkit.ValueCallback<Array<Uri>>?>(null) }
    var webViewRef by remember { mutableStateOf<WebView?>(null) }
    var pendingPermission by remember { mutableStateOf<android.webkit.PermissionRequest?>(null) }
    var pageLoadError by remember { mutableStateOf(false) }
    var pageTimedOut by remember { mutableStateOf(false) }
    var pageLoaded by remember { mutableStateOf(false) } // État réel du chargement de la page intégrée.

    LaunchedEffect(webViewRef, pageLoaded, pageLoadError) {
        if (webViewRef != null && !pageLoaded && !pageLoadError) {
            delay(32_000)
            if (!pageLoaded && !pageLoadError) pageTimedOut = true
        }
    }
    val permissionLauncher = rememberLauncherForActivityResult(ActivityResultContracts.RequestMultiplePermissions()) { result ->
        val request = pendingPermission
        if (request != null) {
            val granted = result.values.all { it }
            if (granted) request.grant(request.resources) else request.deny()
            pendingPermission = null
        }
    }
    val picker = rememberLauncherForActivityResult(ActivityResultContracts.GetContent()) { uri ->
        fileCallback?.onReceiveValue(if (uri == null) null else arrayOf(uri))
        fileCallback = null
    }
    BackHandler(enabled = true) {
        val web = webViewRef
        if (web != null && web.canGoBack()) web.goBack() else onBack()
    }
    Box(Modifier.fillMaxSize()) {
    AndroidView(
        modifier = Modifier.fillMaxSize(),
        factory = { context ->
            WebView(context).apply {
                webViewRef = this
                setBackgroundColor(android.graphics.Color.BLACK)
                overScrollMode = WebView.OVER_SCROLL_NEVER
                isVerticalScrollBarEnabled = false
                settings.javaScriptEnabled = true
                settings.domStorageEnabled = true
                settings.databaseEnabled = true
                settings.mediaPlaybackRequiresUserGesture = false
                settings.allowFileAccess = true
                settings.javaScriptCanOpenWindowsAutomatically = false
                settings.mixedContentMode = WebSettings.MIXED_CONTENT_NEVER_ALLOW
                webViewClient = object : WebViewClient() {
                    override fun onPageStarted(view: WebView?, url: String?, favicon: android.graphics.Bitmap?) {
                        super.onPageStarted(view, url, favicon)
                        pageLoadError = false
                        pageTimedOut = false
                        pageLoaded = false
                    }
                    override fun onPageFinished(view: WebView?, url: String?) {
                        super.onPageFinished(view, url)
                        if (url?.startsWith("https://katete474.github.io/gagne-avec-ton-intelligence/") == true) {
                            // Ne pas confondre HTML téléchargé et application réellement démarrée.
                            // Le site positionne __akStartupReady après le premier rendu du fil,
                            // ou __akStartupErrorShown si une erreur JavaScript est interceptée.
                            fun verifyStartup(attempt: Int) {
                                val current = view ?: return
                                current.evaluateJavascript(
                                    "(function(){return !!window.__akStartupReady || !!window.__akStartupErrorShown;})()"
                                ) { result ->
                                    if (result == "true") {
                                        pageLoaded = true
                                        pageTimedOut = false
                                        onPageReady()
                                    } else if (attempt < 60) {
                                        current.postDelayed({ verifyStartup(attempt + 1) }, 500)
                                    } else {
                                        pageTimedOut = true
                                    }
                                }
                            }
                            verifyStartup(0)
                        }
                    }
                    override fun onReceivedError(view: WebView?, request: android.webkit.WebResourceRequest?, error: android.webkit.WebResourceError?) {
                        super.onReceivedError(view, request, error)
                        if (request?.isForMainFrame == true) { pageLoadError = true; onPageReady() }
                    }
                    override fun onReceivedHttpError(view: WebView?, request: android.webkit.WebResourceRequest?, response: android.webkit.WebResourceResponse?) {
                        super.onReceivedHttpError(view, request, response)
                        if (request?.isForMainFrame == true && (response?.statusCode ?: 200) >= 400) { pageLoadError = true; onPageReady() }
                    }
                }
                webChromeClient = object : WebChromeClient() {
                    override fun onPermissionRequest(request: android.webkit.PermissionRequest?) {
                        if (request == null) return
                        val needed = mutableListOf<String>()
                        if (request.resources.contains(android.webkit.PermissionRequest.RESOURCE_VIDEO_CAPTURE)) needed.add(android.Manifest.permission.CAMERA)
                        if (request.resources.contains(android.webkit.PermissionRequest.RESOURCE_AUDIO_CAPTURE)) needed.add(android.Manifest.permission.RECORD_AUDIO)
                        if (needed.isEmpty()) { request.deny(); return }
                        val missing = needed.filter { androidx.core.content.ContextCompat.checkSelfPermission(context, it) != android.content.pm.PackageManager.PERMISSION_GRANTED }
                        if (missing.isEmpty()) request.grant(request.resources) else {
                            pendingPermission = request
                            permissionLauncher.launch(missing.toTypedArray())
                        }
                    }
                    override fun onShowFileChooser(
                        webView: WebView?,
                        callback: android.webkit.ValueCallback<Array<Uri>>?,
                        params: FileChooserParams?
                    ): Boolean {
                        fileCallback?.onReceiveValue(null)
                        fileCallback = callback
                        picker.launch("*/*")
                        return true
                    }
                }
                loadUrl("https://katete474.github.io/gagne-avec-ton-intelligence/")
            }
        },
        update = { webViewRef = it }
    )
    if (pageLoadError || pageTimedOut) {
        Column(
            Modifier.align(Alignment.Center).padding(24.dp)
                .background(Color(0xFF111A2D), RoundedCornerShape(16.dp)).padding(20.dp),
            horizontalAlignment = Alignment.CenterHorizontally
        ) {
            Text("Connexion impossible", color = Color.White, fontWeight = FontWeight.Bold)
            Spacer(Modifier.height(8.dp))
            Text(if (pageTimedOut) "Le démarrage du fil vidéo a dépassé 32 secondes." else "Vérifiez votre connexion puis réessayez.", color = Color.LightGray)
            Spacer(Modifier.height(12.dp))
            Button(onClick = { pageLoadError = false; pageTimedOut = false; pageLoaded = false; webViewRef?.reload() }) {
                Text("Réessayer")
            }
        }
    }
    }
}

@Composable
private fun NativeVideoCard(video: VideoItem, autoplay: Boolean) {
    val context = LocalContext.current
    val scope = rememberCoroutineScope()
    var liked by remember(video.id) { mutableStateOf(false) }
    var likes by remember(video.id) { mutableIntStateOf(0) }
    var comments by remember(video.id) { mutableStateOf<List<FeedComment>>(emptyList()) }
    var commentsOpen by remember { mutableStateOf(false) }
    var commentText by remember { mutableStateOf("") }
    var actionMessage by remember { mutableStateOf("") }
    var busy by remember { mutableStateOf(false) }

    var playbackError by remember(video.id) { mutableStateOf<String?>(null) }
    var playbackState by remember(video.id) { mutableIntStateOf(Player.STATE_IDLE) }
    val player = remember(video.id, video.isPhoto) {
        if (video.isPhoto) null else {
            val renderers = DefaultRenderersFactory(context).setEnableDecoderFallback(true)
            ExoPlayer.Builder(context, renderers).build().apply {
                addListener(object : Player.Listener {
                    override fun onPlaybackStateChanged(state: Int) {
                        playbackState = state
                        if (state == Player.STATE_READY) playbackError = null
                    }
                    override fun onPlayerError(error: androidx.media3.common.PlaybackException) {
                        playbackError = when (error.errorCode) {
                            androidx.media3.common.PlaybackException.ERROR_CODE_DECODER_INIT_FAILED,
                            androidx.media3.common.PlaybackException.ERROR_CODE_DECODING_FAILED ->
                                "Ce format vidéo n’est pas pris en charge par ce téléphone."
                            androidx.media3.common.PlaybackException.ERROR_CODE_IO_NETWORK_CONNECTION_FAILED,
                            androidx.media3.common.PlaybackException.ERROR_CODE_IO_NETWORK_CONNECTION_TIMEOUT ->
                                "Connexion interrompue pendant le chargement de la vidéo."
                            else -> "Cette vidéo n’a pas pu être lue. Vérifiez Internet puis réessayez."
                        }
                    }
                })
                setMediaItem(MediaItem.fromUri(video.streamUrl))
                repeatMode = Player.REPEAT_MODE_OFF
                playWhenReady = autoplay
                prepare()
            }
        }
    }
    DisposableEffect(player) { onDispose { player?.release() } }
    LaunchedEffect(autoplay, player) {
        if (autoplay) player?.play() else player?.pause()
    }

    suspend fun callAction(action: String, extra: Map<String, String> = emptyMap()): FeedActionResponse {
        val response = withContext(Dispatchers.IO) {
            supabase.functions.invoke("albertka-feed", body = buildJsonObject {
                put("action", action)
                put("video_id", video.id)
                extra.forEach { (key, value) -> put(key, value) }
            })
        }
        return response.body<FeedActionResponse>()
    }

    LaunchedEffect(video.id) {
        try { callAction("view") } catch (_: Exception) { }
    }

    Column(
        Modifier.fillMaxWidth().padding(horizontal = 10.dp)
            .background(Color(0xFF111A2D), RoundedCornerShape(14.dp))
    ) {
        if (video.isPhoto) {
            coil.compose.AsyncImage(
                model = video.streamUrl,
                contentDescription = video.titre ?: "Photo publiée sur ALBERT-KA",
                modifier = Modifier.fillMaxWidth().heightIn(min = 220.dp, max = 440.dp),
                contentScale = androidx.compose.ui.layout.ContentScale.Fit
            )
        } else {
            Box(
                Modifier.fillMaxWidth().heightIn(min = 220.dp, max = 440.dp)
                    .background(Color.Black),
                contentAlignment = Alignment.Center
            ) {
                AndroidView(
                    factory = { ctx ->
                        android.view.TextureView(ctx).apply {
                            // Surface vidéo directement attachée à ExoPlayer :
                            // elle reste dans la hiérarchie de vues, sans volet noir PlayerView.
                            setBackgroundColor(android.graphics.Color.TRANSPARENT)
                            player?.setVideoTextureView(this)
                        }
                    },
                    update = { view -> player?.setVideoTextureView(view) },
                    modifier = Modifier.fillMaxWidth().height(360.dp)
                )
                Row(
                    Modifier.fillMaxWidth().padding(horizontal = 12.dp),
                    horizontalArrangement = Arrangement.Center,
                    verticalAlignment = Alignment.CenterVertically
                ) {
                    TextButton(onClick = {
                        if (player?.isPlaying == true) player.pause() else player?.play()
                    }) {
                        Text(if (player?.isPlaying == true) "Pause" else "Lire la vidéo", color = Color(0xFFFFD34E))
                    }
                    TextButton(onClick = {
                        playbackError = null
                        player?.seekTo(0)
                        player?.prepare()
                        if (autoplay) player?.play()
                    }) {
                        Text("Recommencer", color = Color.White)
                    }
                }
                if (playbackError != null) {
                    Column(
                        Modifier.align(Alignment.Center).padding(18.dp)
                            .background(Color(0xDD10192B), RoundedCornerShape(14.dp))
                            .padding(16.dp),
                        horizontalAlignment = Alignment.CenterHorizontally
                    ) {
                        Text(playbackError ?: "Lecture impossible", color = Color.White)
                        Spacer(Modifier.height(10.dp))
                        Button(onClick = {
                            playbackError = null
                            player?.seekTo(0)
                            player?.prepare()
                            if (autoplay) player?.play()
                        }) { Text("Réessayer la vidéo") }
                    }
                } else if (playbackState == Player.STATE_BUFFERING) {
                    CircularProgressIndicator(color = Color(0xFFFFC928))
                }
            }
        }
        Column(Modifier.padding(12.dp)) {
            Text(video.nom_createur ?: "Créateur ALBERT-KA", color = Color(0xFFFFD34E), fontWeight = FontWeight.Bold)
            if (!video.titre.isNullOrBlank()) {
                Spacer(Modifier.height(3.dp))
                Text(video.titre, color = Color.White, fontWeight = FontWeight.SemiBold)
            }
            if (!video.description.isNullOrBlank()) {
                Spacer(Modifier.height(4.dp))
                Text(video.description, color = Color.White)
            }
            Text("Vues : ${video.vues ?: 0}", color = Color.LightGray, style = MaterialTheme.typography.labelSmall)
            Row(verticalAlignment = Alignment.CenterVertically) {
                TextButton(enabled = !busy, onClick = {
                    scope.launch {
                        busy = true
                        try {
                            val response = withContext(Dispatchers.IO) {
                                supabase.functions.invoke("albertka-feed", body = buildJsonObject {
                                    put("action", "like")
                                    put("video_id", video.id)
                                    put("liked", !liked)
                                })
                            }
                            val result = response.body<FeedActionResponse>()
                            if (result.ok) {
                                liked = result.liked ?: !liked
                                likes = result.likes ?: likes
                                actionMessage = ""
                            } else actionMessage = result.error ?: "Action impossible."
                        } catch (_: Exception) { actionMessage = "Connexion impossible." }
                        busy = false
                    }
                }) { Text(if (liked) "♥ Aimé ($likes)" else "♡ J’aime ($likes)", color = Color(0xFFFFD34E)) }
                TextButton(onClick = {
                    commentsOpen = true
                    scope.launch {
                        try {
                            comments = callAction("comments").comments
                        } catch (_: Exception) { actionMessage = "Commentaires indisponibles." }
                    }
                }) { Text("Commentaires", color = Color.White) }
                TextButton(onClick = {
                    val send = android.content.Intent(android.content.Intent.ACTION_SEND).apply {
                        type = "text/plain"
                        putExtra(android.content.Intent.EXTRA_TEXT, "Regardez cette vidéo sur ALBERT-KA : ${video.streamUrl}")
                    }
                    context.startActivity(android.content.Intent.createChooser(send, "Partager la vidéo"))
                }) { Text("Partager", color = Color.White) }
            }
            if (actionMessage.isNotBlank()) Text(actionMessage, color = Color(0xFFFFB4AB), style = MaterialTheme.typography.bodySmall)
        }
    }

    if (commentsOpen) {
        AlertDialog(
            onDismissRequest = { commentsOpen = false },
            title = { Text("Commentaires") },
            text = {
                Column {
                    if (comments.isEmpty()) Text("Aucun commentaire pour le moment.")
                    else comments.forEach { c ->
                        Text(c.nom_auteur, fontWeight = FontWeight.Bold)
                        Text(c.contenu)
                        Spacer(Modifier.height(8.dp))
                    }
                    OutlinedTextField(
                        value = commentText,
                        onValueChange = { commentText = it },
                        label = { Text("Votre commentaire") },
                        modifier = Modifier.fillMaxWidth()
                    )
                }
            },
            confirmButton = {
                TextButton(enabled = commentText.isNotBlank() && !busy, onClick = {
                    scope.launch {
                        busy = true
                        try {
                            val response = withContext(Dispatchers.IO) {
                                supabase.functions.invoke("albertka-feed", body = buildJsonObject {
                                    put("action", "comment")
                                    put("video_id", video.id)
                                    put("name", "Visiteur ALBERT-KA")
                                    put("content", commentText.trim())
                                })
                            }
                            val result = response.body<CommentPostResponse>()
                            if (result.ok) {
                                comments = comments + FeedComment("Visiteur ALBERT-KA", commentText.trim())
                                commentText = ""
                            } else actionMessage = result.error ?: "Publication impossible."
                        } catch (_: Exception) { actionMessage = "Connexion impossible." }
                        busy = false
                    }
                }) { Text("Envoyer") }
            },
            dismissButton = { TextButton(onClick = { commentsOpen = false }) { Text("Fermer") } }
        )
    }
}
