// First, so that it also catches a fault while the app starts.
import "./src/monitoring";
import { registerRootComponent } from "expo";
import { Platform } from "react-native";

// One app for every screen. Only the half that this device needs is loaded.
const App: typeof import("./src/app").default = Platform.isTV
  ? require("./src/app").default
  : require("./src/mobile/app").default;

registerRootComponent(App);
