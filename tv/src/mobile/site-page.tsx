import {
  createContext,
  useCallback,
  useContext,
  useRef,
  useState,
  type ReactNode,
  type RefObject,
} from "react";
import {
  KeyboardAvoidingView,
  Linking,
  Modal,
  Platform,
  StyleSheet,
  View,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { WebView } from "react-native-webview";
import { openBrowserAsync } from "expo-web-browser";
import ArrowLeft from "lucide-react-native/icons/arrow-left";
import X from "lucide-react-native/icons/x";
import { SignedOutError } from "../apple/api";
import { PausedContext } from "../apple/use-refreshed";
import { HOME_ORIGIN, keepsCrashing } from "../home";
import { checkSignedIn } from "./api";
import { useColours } from "./look";
import { Button, IconButton, Words } from "./parts";
import { siteStep } from "./words";

/**
 * A page of the family's website, inside the app and already signed in: the
 * page and the app share the same cookies. Nobody is sent to a browser, where
 * they would have to sign in again. The app asks nothing meanwhile, because
 * renewing the sign-in in two places at once would end it.
 */

/** Tells the site to leave out its own navigation: lib/hooks/use-phone-app.ts. */
const IN_APP = "window.BunduFamilyApp = true; true;";

interface Page {
  title: string;
  path: string;
}

const OpenSiteContext = createContext<(page: Page) => void>(() => {});

/** Opens a page of the website over the app. */
export const useOpenSite = () => useContext(OpenSiteContext);

/** A page from elsewhere opens in a browser sheet, and never as the family home. */
function openElsewhere(url: string) {
  const opened = url.startsWith("https:")
    ? openBrowserAsync(url)
    : Linking.openURL(url);
  void opened.catch(() => {});
}

function SitePage({
  page: { title, path },
  browser,
  canGoBack,
  onCanGoBack,
  onClose,
}: {
  page: Page;
  browser: RefObject<WebView<object> | null>;
  canGoBack: boolean;
  onCanGoBack: (canGoBack: boolean) => void;
  onClose: () => void;
}) {
  const colours = useColours();
  const insets = useSafeAreaInsets();
  const [attempt, setAttempt] = useState(0);
  const [failed, setFailed] = useState(false);
  const asked = useRef(false);
  const lastCrash = useRef<number | null>(null);

  const again = () => {
    setFailed(false);
    onCanGoBack(false);
    setAttempt((n) => n + 1);
  };
  /** The phone may close a page when it needs the memory. */
  const crashed = () => {
    const now = Date.now();
    if (keepsCrashing(lastCrash.current, now)) setFailed(true);
    else again();
    lastCrash.current = now;
  };

  /** Says whether the page itself goes there. */
  const follow = (url: string) => {
    const step = siteStep(url, HOME_ORIGIN);
    if (step === "stay") return true;
    if (step === "elsewhere") openElsewhere(url);
    if (step === "app") onClose();
    if (step === "sign-in") {
      // The sign-in may only need renewing, which the app does by asking.
      if (asked.current) onClose();
      else {
        asked.current = true;
        checkSignedIn().then(again, onClose);
      }
    }
    return false;
  };

  return (
    <KeyboardAvoidingView
      behavior="padding"
      // An iPhone's web page makes room for the keyboard by itself.
      enabled={Platform.OS === "android"}
      style={[
        styles.fill,
        {
          backgroundColor: colours.background,
          paddingTop: insets.top,
          paddingLeft: insets.left,
          paddingRight: insets.right,
        },
      ]}
    >
      <View style={[styles.header, { borderColor: colours.border }]}>
        <IconButton icon={X} label="Close" onPress={onClose} />
        {canGoBack && !failed && (
          <IconButton
            icon={ArrowLeft}
            label="Back"
            onPress={() => browser.current?.goBack()}
          />
        )}
        <Words bold accessibilityRole="header" style={styles.fill}>
          {title}
        </Words>
      </View>
      {failed ? (
        <View style={styles.failed}>
          <Words>
            This page can&apos;t be shown. Check that you are online.
          </Words>
          <Button onPress={again}>Try again</Button>
        </View>
      ) : (
        <WebView
          key={attempt}
          ref={browser}
          source={{ uri: HOME_ORIGIN + path }}
          sharedCookiesEnabled
          // Nothing of this person stays behind after they sign out.
          cacheEnabled={false}
          injectedJavaScriptBeforeContentLoaded={IN_APP}
          originWhitelist={["*"]}
          setSupportMultipleWindows={false}
          allowsBackForwardNavigationGestures
          onShouldStartLoadWithRequest={({ url, isTopFrame }) =>
            isTopFrame === false || follow(url)
          }
          // Links within the site change the page without loading it.
          onNavigationStateChange={({ url, canGoBack: more }) => {
            onCanGoBack(more);
            if (siteStep(url, HOME_ORIGIN) === "app") onClose();
          }}
          onError={() => setFailed(true)}
          onContentProcessDidTerminate={crashed}
          onRenderProcessGone={crashed}
          style={{ backgroundColor: colours.background }}
        />
      )}
    </KeyboardAvoidingView>
  );
}

export function SitePages({
  onSignedOut,
  children,
}: {
  onSignedOut: () => void;
  children: ReactNode;
}) {
  const [page, setPage] = useState<Page | null>(null);
  const [canGoBack, setCanGoBack] = useState(false);
  const browser = useRef<WebView<object>>(null);
  const close = useCallback(() => {
    setPage(null);
    setCanGoBack(false);
    // They may have signed out there.
    checkSignedIn().catch((error) => {
      if (error instanceof SignedOutError) onSignedOut();
    });
  }, [onSignedOut]);
  return (
    <OpenSiteContext value={setPage}>
      <PausedContext value={page !== null}>{children}</PausedContext>
      <Modal
        visible={page !== null}
        animationType="slide"
        supportedOrientations={["portrait", "landscape"]}
        onRequestClose={() => (canGoBack ? browser.current?.goBack() : close())}
      >
        {page && (
          <SitePage
            page={page}
            browser={browser}
            canGoBack={canGoBack}
            onCanGoBack={setCanGoBack}
            onClose={close}
          />
        )}
      </Modal>
    </OpenSiteContext>
  );
}

const styles = StyleSheet.create({
  fill: { flex: 1 },
  header: {
    minHeight: 56,
    flexDirection: "row",
    alignItems: "center",
    gap: 9,
    paddingHorizontal: 7,
    borderBottomWidth: 1,
  },
  failed: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    gap: 16,
    padding: 28,
  },
});
