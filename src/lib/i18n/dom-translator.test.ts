import { afterEach, describe, expect, it } from "vitest";
import { DomTranslator, buildTranslator } from "./dom-translator";

const catalog = {
  "Post a doubt": "डाउट पोस्ट करें",
  "{0} min left": "{0} मिनट बाकी",
  "{0} is expecting you": "{0} आपका इंतज़ार कर रहे हैं",
  Scheduled: "निर्धारित",
  "Status: {0}": "स्थिति: {0}",
  "Search doubts": "डाउट खोजें",
  "({0})": "({0})",
  "{0} ({1})": "{0} ({1})",
  "Class 11-12": "कक्षा 11-12",
  Mathematics: "गणित",
};

const flush = () => new Promise((resolve) => setTimeout(resolve, 0));

describe("buildTranslator", () => {
  const translate = buildTranslator(catalog);

  it("translates exact strings, ignoring spacing differences", () => {
    expect(translate("Post a doubt")).toBe("डाउट पोस्ट करें");
    expect(translate("  Post\n   a doubt ")).toBe("डाउट पोस्ट करें");
    expect(translate("Post\u00a0a doubt")).toBe("डाउट पोस्ट करें");
  });

  it("fills patterns, translating slot values it knows", () => {
    expect(translate("12 min left")).toBe("12 मिनट बाकी");
    expect(translate("Asha Rao is expecting you")).toBe("Asha Rao आपका इंतज़ार कर रहे हैं");
    expect(translate("Status: Scheduled")).toBe("स्थिति: निर्धारित");
  });

  it("uses word-less patterns only when they translate a slot", () => {
    expect(translate("(Class 11-12)")).toBe("(कक्षा 11-12)");
    expect(translate("Mathematics (Class 11-12)")).toBe("गणित (कक्षा 11-12)");
    expect(translate("(Something (unknown))")).toBeNull();
  });

  it("leaves unknown text and numbers alone", () => {
    expect(translate("Something new")).toBeNull();
    expect(translate("42")).toBeNull();
    expect(translate("")).toBeNull();
  });
});

describe("DomTranslator", () => {
  let translator: DomTranslator | null = null;
  afterEach(() => {
    translator?.stop();
    document.body.innerHTML = "";
  });

  function mount(html: string) {
    document.body.innerHTML = html;
    translator = new DomTranslator(document.body, buildTranslator(catalog));
    translator.start();
  }

  it("translates text and readable attributes, keeping spacing", () => {
    mount('<p>Post a doubt </p><input placeholder="Search doubts" value="Post a doubt"><span title="Scheduled">x</span>');
    expect(document.querySelector("p")!.textContent).toBe("डाउट पोस्ट करें ");
    expect(document.querySelector("input")!.getAttribute("placeholder")).toBe("डाउट खोजें");
    expect(document.querySelector("input")!.value).toBe("Post a doubt");
    expect(document.querySelector("span")!.getAttribute("title")).toBe("निर्धारित");
  });

  it("never touches translate=no content", () => {
    mount('<h2 translate="no">Post a doubt</h2><div translate="no"><b>Scheduled</b></div>');
    expect(document.querySelector("h2")!.textContent).toBe("Post a doubt");
    expect(document.querySelector("b")!.textContent).toBe("Scheduled");
  });

  it("follows text the app adds or changes later", async () => {
    mount("<main></main>");
    const p = document.createElement("p");
    p.textContent = "Scheduled";
    document.querySelector("main")!.appendChild(p);
    await flush();
    expect(p.textContent).toBe("निर्धारित");
    // the app re-renders with new English text
    p.firstChild!.nodeValue = "5 min left";
    await flush();
    expect(p.textContent).toBe("5 मिनट बाकी");
  });

  it("puts the English back when stopped", () => {
    mount('<p>Post a doubt</p><input placeholder="Search doubts">');
    translator!.stop();
    translator = null;
    expect(document.querySelector("p")!.textContent).toBe("Post a doubt");
    expect(document.querySelector("input")!.getAttribute("placeholder")).toBe("Search doubts");
  });
});
