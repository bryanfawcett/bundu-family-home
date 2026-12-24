// First, so that it also catches a fault while the app starts.
import "./src/monitoring";
import { registerRootComponent } from "expo";
import App from "./src/app";

registerRootComponent(App);
