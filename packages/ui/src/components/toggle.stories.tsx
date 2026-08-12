import type { Meta, StoryObj } from "@storybook/react-vite";
import { BoldIcon } from "lucide-react";
import { fn } from "storybook/test";

import { Toggle } from "./toggle";

const meta = {
  args: {
    children: (
      <>
        <BoldIcon />
        Bold
      </>
    ),
    onPressedChange: fn(),
  },
  argTypes: {
    size: {
      control: "select",
      options: ["default", "sm", "lg"],
    },
    variant: {
      control: "select",
      options: ["default", "outline"],
    },
  },
  component: Toggle,
  parameters: {
    layout: "centered",
  },
  tags: ["autodocs"],
  title: "Components/Toggle",
} satisfies Meta<typeof Toggle>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Default: Story = {
  args: {
    variant: "default",
  },
};

export const Outline: Story = {
  args: {
    variant: "outline",
  },
};

export const Pressed: Story = {
  args: {
    defaultPressed: true,
  },
};

export const IconOnly: Story = {
  args: {
    "aria-label": "Toggle bold",
    children: <BoldIcon />,
    variant: "outline",
  },
};

export const Disabled: Story = {
  args: {
    disabled: true,
  },
};
