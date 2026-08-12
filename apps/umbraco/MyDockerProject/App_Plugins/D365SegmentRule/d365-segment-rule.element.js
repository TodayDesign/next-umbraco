import { UMB_AUTH_CONTEXT } from "@umbraco-cms/backoffice/auth";
import { css, html, nothing } from "@umbraco-cms/backoffice/external/lit";
import { UeSegmentRuleBaseElement } from "@umbraco-engage/backoffice/personalization";

// Back-office editor for the D365 segment rule.
//
// Extends Engage's own UeSegmentRuleBaseElement, which is published through the
// @umbraco-engage/backoffice importmap. The base class supplies the rule card chrome, the
// Include/Exclude toggle, and `updateParameterValue()` — the method whose result the segment
// workspace reads off `this.pending` when the editor saves the rule.
//
// IMPORTANT: this module is loaded by a `backofficeEntryPoint` extension, not by the
// `engageSegmentRule` manifest. Engage instantiates a rule editor with
// `document.createElement(manifest.elementName)` and never imports the manifest's `js`, so the
// custom element has to already be defined by the time the segment workspace renders. Put a
// `js` on the rule manifest alone and the parameter appears in the picker but its "Setup the
// parameter" pane renders nothing — an unknown element.
//
// The segment list is fetched from the CRM on open rather than stored anywhere. That is the
// whole point: a segment added in D365 appears here on the next open, with no code change and
// no sync job.

const ELEMENT_NAME = "d365-segment-rule";
const SEGMENTS_ENDPOINT = "/umbraco/management/api/v1/d365/segments";
const CONFIG_KEY = "segments";

export class D365SegmentRuleElement extends UeSegmentRuleBaseElement {
  static properties = {
    _error: { state: true },
    _loading: { state: true },
    _segments: { state: true },
  };

  static styles = [
    ...(UeSegmentRuleBaseElement.styles ?? []),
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
    `,
  ];

  #auth;

  constructor() {
    super();
    this._segments = [];
    this._loading = true;
    this._error = undefined;

    // The auth context supplies the back-office token and server URL. Deliberately NOT
    // umbHttpClient: its request pipeline never settles when called from here (get(),
    // request() and get({parseAs}) all hang indefinitely), while a plain fetch carrying the
    // same bearer token returns immediately. Load is kicked off when the context arrives
    // rather than in connectedCallback, since the context may resolve later.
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
        {
          headers: { Authorization: `Bearer ${token}` },
        }
      );

      if (!res.ok) {
        throw new Error(`HTTP ${res.status} from ${SEGMENTS_ENDPOINT}`);
      }

      const data = await res.json();
      this._segments = Array.isArray(data) ? data : [];
      this._error = undefined;
    } catch (error) {
      // A CRM outage must not break the segment editor — surface it and let the editor
      // continue working with whatever is already configured on the rule. The reason is shown
      // rather than swallowed: the two realistic causes (CRM unreachable vs back-office token
      // rejected) need different fixes, and a bare "something went wrong" hides which.
      this._error = `Could not load D365 segments — ${error instanceof Error ? error.message : "unknown error"}`;
      this._segments = [];
    } finally {
      this._loading = false;
    }
  }

  /** Codes currently selected on this rule. */
  get #selected() {
    const configured = this.value?.config?.[CONFIG_KEY];
    return Array.isArray(configured) ? configured : [];
  }

  #toggle(code, checked) {
    const next = checked
      ? [...new Set([...this.#selected, code])]
      : this.#selected.filter((entry) => entry !== code);

    this.value = {
      ...this.value,
      config: { ...this.value?.config, [CONFIG_KEY]: next },
    };

    // Hands the new value to the base class, which stages it on `pending` for the workspace.
    this.updateParameterValue(next, CONFIG_KEY);
    this.requestUpdate();
  }

  renderEditor() {
    if (this._loading) {
      return html`<uui-loader></uui-loader>`;
    }

    if (this._error) {
      return html`<p class="error">${this._error}</p>`;
    }

    if (this._segments.length === 0) {
      return html`<p class="segment-description">
        D365 returned no segments.
      </p>`;
    }

    return html`<div id="segments">
      ${this._segments.map(
        (segment) => html`<uui-checkbox
          .label=${segment.name}
          .value=${segment.code}
          ?checked=${this.#selected.includes(segment.code)}
          @change=${(event) => this.#toggle(segment.code, event.target.checked)}
        >
          ${segment.name}
          ${
            segment.description
              ? html`<span class="segment-description"> — ${segment.description}</span>`
              : nothing
          }
        </uui-checkbox>`
      )}
    </div>`;
  }

  renderReadOnly() {
    const selected = this.#selected;
    if (selected.length === 0) {
      return html`none selected`;
    }

    // Show CRM display names where known, and mark codes the CRM no longer defines so a stale
    // rule is visible here as well as via ISegmentRule.HasStaleReferences on the server.
    return html`${selected
      .map((code) => {
        const match = this._segments.find((segment) => segment.code === code);
        return match ? match.name : `${code} (not in D365)`;
      })
      .join(", ")}`;
  }
}

// The manifest pairs `js` with `elementName`, so registering the custom element here is all
// the back office needs — no default export.
customElements.define(ELEMENT_NAME, D365SegmentRuleElement);
