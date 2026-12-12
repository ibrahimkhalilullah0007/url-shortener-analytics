import { createElement } from "react";
import { renderToString } from "react-dom/server";
import { describe, expect, it } from "vitest";
import App from "./App";

describe("customer journey section", () => {
  it("renders the journey heading, audience line and every step", () => {
    const html = renderToString(createElement(App));
    expect(html).toContain("How it works");
    expect(html).toContain("For a marketer sharing campaign links");
    expect(html).toContain("Paste your long address");
    expect(html).toContain("Create the link");
    expect(html).toContain("Copy and share it");
    expect(html).toContain("Watch clicks arrive");
    expect(html).toContain("Open the analytics");
    expect(html).toContain("Manage your links");
    expect(html).toContain("sample domain");
    expect(html).toContain("sample click histories");
    expect(html).toContain("Your links");
    expect(html).toContain("jump to search");
  });
});
