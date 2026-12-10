import React from "react";
import ReactDOM from "react-dom";
import { Index } from "./components/ui";

function mountApp() {
  const root = document.getElementById("ui");
  if (!root) return;
  ReactDOM.render(<Index />, root);
}

export { mountApp };
