import { UMB_AUTH_CONTEXT } from "@umbraco-cms/backoffice/auth";
import { css, html, nothing } from "@umbraco-cms/backoffice/external/lit";
import { UmbLitElement } from "@umbraco-cms/backoffice/lit-element";

// Property editor for choosing D365 segment codes, used by the `d365Segments` property on an
// access group (Settings > Access Groups).
//
// The list is fetched from the CRM every time the editor opens rather than stored anywhere, so a
// segment added in D365 is selectable here immediately — the same live-read the Engage segment
// rule editor uses (App_Plugins/D365SegmentRule), pointed at the same authenticated proxy.
//
// STORED AS A COMMA-SEPARATED STRING, on purpose. The schema behind this UI is
// Umbraco.Plain.String, so what lands in the database and in the uSync file is
// "senior-doctor, junior-doctor" — readable in a diff, and parsed on the server by the same
// splitter that has always read this property. Swapping the UI in changed no storage format and
// no server code; a JSON array would have changed both for no editor-visible gain.
//
// NEVER SILENTLY DROPS A CODE IT DOES NOT RECOGNISE. If the CRM is unreachable, or a code has been
// retired from D365, that code is still rendered — checked, and flagged — instead of vanishing
// from the checkbox list. Rebuilding the value purely from what the CRM returned would mean an
// editor opening this page during a CRM outage and pressing Save wipes the access mapping, which
// is a silent widening or narrowing of who can read gated content.

const ELEMENT_NAME = "d365-segment-picker";
const SEGMENTS_ENDPOINT = "/umbraco/management/api/v1/d365/segments";
const SEPARATOR = /[,;]/;

class D365SegmentPickerElement extends UmbLitElement {
  static properties = {
    _error: { state: true },
    _loading: { state: true },
    _segments: { state: true },
    readonly: { reflect: true, type: Boolean },
    value: { type: String },
  };

  static styles = [
    css`
      #segments {
        display: flex;
        flex-direction: column;
        gap: var(--uui-size-space-2, 6px);
      }
      .segment-description {
        color: var(--uui-color-text-alt);
        font-size: var(--uui-type-small-size, 12px);
      }
      .error {
        color: var(--uui-color-danger);
      }
      .stale {
        color: var(--uui-color-warning-emphasis, #b8860b);
      }
    `,
  ];

  #auth;

  constructor() {
    super();
    this.value = "";
    this.readonly = false;
    this._segments = [];
    this._loading = true;
    this._error = undefined;

    // The auth context supplies the back-office token and server URL. Deliberately NOT
    // umbHttpClient — its request pipeline never settles when called from a plugin like this,
    // while a plain fetch carrying the same bearer token returns immediately. Loading starts when
    // the context arrives rather than in connectedCallback, since it may resolve later.
    this.consumeContext(UMB_AUTH_CONTEXT, (auth) => {
      this.#auth = auth;
      if (auth) {
        this.#loadSegments();
      }
    });
  }

  async #loadSegments() {
    try {
      const token = await this.#auth.getLatestToken();
      const res = await fetch(
        `${this.#auth.getServerUrl()}${SEGMENTS_ENDPOINT}`,
        { headers: { Authorization: `Bearer ${token}` } }
      );

      if (!res.ok) {
        throw new Error(`HTTP ${res.status} from ${SEGMENTS_ENDPOINT}`);
      }

      const data = await res.json();
      this._segments = Array.isArray(data) ? data : [];
      this._error = undefined;
    } catch (error) {
      // A CRM outage must not break the editor. The reason is shown rather than swallowed: the
      // two realistic causes (CRM unreachable vs back-office token rejected) need different
      // fixes, and a bare "something went wrong" hides which. Whatever is already selected stays
      // selected and stays saveable.
      this._error = `Could not load D365 segments — ${error instanceof Error ? error.message : "unknown error"}`;
      this._segments = [];
    } finally {
      this._loading = false;
    }
  }

  /** Codes currently stored on this property. */
  get #selected() {
    return (this.value ?? "")
      .split(SEPARATOR)
      .map((code) => code.trim())
      .filter((code) => code.length > 0);
  }

  #commit(codes) {
    this.value = [...new Set(codes)].join(", ");

    // Must be non-bubbling and non-composed. Umbraco's <umb-property> checks that
    // `composedPath()[0]` IS this element and logs an error and discards the value otherwise —
    // see _onPropertyEditorChange in property.element.ts. That is also why the inner checkbox's
    // own change event is stopped in #toggle rather than allowed to escape.
    this.dispatchEvent(new Event("change"));
  }

  #toggle(event, code) {
    // uui-checkbox fires a change event of its own that bubbles and is composed. Left alone it
    // reaches <umb-property> with the checkbox as its target, which is rejected with a console
    // error and no value written.
    event.stopPropagation();

    const { checked } = event.target;
    this.#commit(
      checked
        ? [...this.#selected, code]
        : this.#selected.filter((entry) => entry !== code)
    );
  }

  /**
   * Selected codes the CRM did not return — retired in D365, or simply unreachable right now.
   * Rendered so they can be seen and removed deliberately, never dropped on the editor's behalf.
   */
  get #unknownSelected() {
    return this.#selected.filter(
      (code) => !this._segments.some((segment) => segment.code === code)
    );
  }

  #renderSegment(code, name, description, stale) {
    return html`<uui-checkbox
      .label=${name}
      .value=${code}
      ?checked=${this.#selected.includes(code)}
      ?disabled=${this.readonly}
      @change=${(event) => this.#toggle(event, code)}
    >
      <span class=${stale ? "stale" : ""}>${name}</span>
      ${
        description
          ? html`<span class="segment-description"> — ${description}</span>`
          : nothing
      }
    </uui-checkbox>`;
  }

  render() {
    if (this._loading) {
      return html`<uui-loader></uui-loader>`;
    }

    const unknown = this.#unknownSelected;

    return html`
      ${this._error ? html`<p class="error">${this._error}</p>` : nothing}
      ${
        this._segments.length === 0 && unknown.length === 0 && !this._error
          ? html`<p class="segment-description">D365 returned no segments.</p>`
          : nothing
      }
      <div id="segments">
        ${this._segments.map((segment) =>
          this.#renderSegment(
            segment.code,
            segment.name,
            segment.description,
            false
          )
        )}
        ${unknown.map((code) =>
          this.#renderSegment(code, code, "not in D365", true)
        )}
      </div>
    `;
  }
}

// Defined for the custom-element path and default-exported for the manifest's `element` path, so
// it resolves whichever way the extension registry loads it.
customElements.define(ELEMENT_NAME, D365SegmentPickerElement);

export default D365SegmentPickerElement;
