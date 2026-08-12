import type { Meta, StoryObj } from "@storybook/react-vite";
import { CheckIcon } from "lucide-react";

import { Badge } from "./badge";

const VARIANTS = [
  "default",
  "secondary",
  "outline",
  "ghost",
  "link",
  "destructive",
] as const;

const meta = {
  args: {
    children: "Badge",
  },
  argTypes: {
    variant: {
      control: "select",
      options: VARIANTS,
    },
  },
  component: Badge,
  parameters: {
    layout: "centered",
  },
  tags: ["autodocs"],
  title: "Components/Badge",
} satisfies Meta<typeof Badge>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Default: Story = {
  args: {
    variant: "default",
  },
};

export const AllVariants: Story = {
  render: () => (
    <div className="flex flex-wrap items-center gap-2">
      {VARIANTS.map((variant) => (
        <Badge key={variant} variant={variant}>
          {variant}
        </Badge>
      ))}
    </div>
  ),
};

export const WithIcon: Story = {
  args: {
    children: (
      <>
        <CheckIcon />
        Verified
      </>
    ),
    variant: "secondary",
  },
};

export const AsLink: Story = {
  args: {
    children: "Documentation",
    render: <a href="#badge-link">Documentation</a>,
    variant: "outline",
  },
};
