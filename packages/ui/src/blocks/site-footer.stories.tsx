import type { Meta, StoryObj } from "@storybook/react-vite";

import { Button } from "../components/button";
import { SiteFooter } from "./site-footer";

const COLUMNS = [
  {
    links: [
      { href: "#analytics", label: "Analytics" },
      { href: "#automation", label: "Automation" },
      { href: "#pricing", label: "Pricing" },
    ],
    title: "Product",
  },
  {
    links: [
      { href: "#about", label: "About" },
      { href: "#careers", label: "Careers" },
      { href: "#contact", label: "Contact" },
    ],
    title: "Company",
  },
];

const meta = {
  component: SiteFooter,
  parameters: {
    layout: "fullscreen",
  },
  tags: ["autodocs"],
  title: "Blocks/SiteFooter",
} satisfies Meta<typeof SiteFooter>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Default: Story = {
  args: {
    copyright: "© 2026 Acme Inc. All rights reserved.",
    logo: "Acme",
    logoHref: "/",
  },
  render: (args) => (
    <SiteFooter
      {...args}
      rightSlot={
        <>
          <Button size="sm" variant="ghost">
            Privacy
          </Button>
          <Button size="sm" variant="ghost">
            Terms
          </Button>
        </>
      }
    >
      {COLUMNS.map((column) => (
        <div className="flex flex-col gap-3" key={column.title}>
          <h2 className="font-medium text-sm">{column.title}</h2>
          <ul className="flex flex-col gap-2">
            {column.links.map((link) => (
              <li key={link.href}>
                <a
                  className="text-muted-foreground text-sm hover:text-foreground"
                  href={link.href}
                >
                  {link.label}
                </a>
              </li>
            ))}
          </ul>
        </div>
      ))}
    </SiteFooter>
  ),
};

export const Minimal: Story = {
  args: {
    copyright: "© 2026 Acme Inc.",
    logo: "Acme",
  },
};
