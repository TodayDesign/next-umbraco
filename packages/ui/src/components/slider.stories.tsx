import type { Meta, StoryObj } from "@storybook/react-vite";
import { fn } from "storybook/test";

import { Slider } from "./slider";

const meta = {
  args: {
    onValueChange: fn(),
  },
  component: Slider,
  parameters: {
    layout: "centered",
  },
  tags: ["autodocs"],
  title: "Components/Slider",
} satisfies Meta<typeof Slider>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Default: Story = {
  args: {
    defaultValue: 50,
  },
  render: (args) => <Slider {...args} className="w-72" />,
};

export const Range: Story = {
  args: {
    defaultValue: [25, 75],
  },
  render: (args) => <Slider {...args} className="w-72" />,
};

export const Steps: Story = {
  args: {
    defaultValue: 40,
    max: 100,
    step: 20,
  },
  render: (args) => <Slider {...args} className="w-72" />,
};

export const Disabled: Story = {
  args: {
    defaultValue: 50,
    disabled: true,
  },
  render: (args) => <Slider {...args} className="w-72" />,
};
