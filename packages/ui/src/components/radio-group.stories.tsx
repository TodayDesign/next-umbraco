import type { Meta, StoryObj } from "@storybook/react-vite";
import { fn } from "storybook/test";

import { Label } from "./label";
import { RadioGroup, RadioGroupItem } from "./radio-group";

const plans = [
  { label: "Starter", value: "starter" },
  { label: "Pro", value: "pro" },
  { label: "Enterprise", value: "enterprise" },
];

const meta = {
  args: {
    defaultValue: "starter",
    onValueChange: fn(),
  },
  component: RadioGroup,
  parameters: {
    layout: "centered",
  },
  tags: ["autodocs"],
  title: "Components/RadioGroup",
} satisfies Meta<typeof RadioGroup>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Default: Story = {
  render: (args) => (
    <RadioGroup {...args} className="flex flex-col gap-2">
      {plans.map((plan) => (
        <div className="flex items-center gap-2" key={plan.value}>
          <RadioGroupItem id={`radio-${plan.value}`} value={plan.value} />
          <Label htmlFor={`radio-${plan.value}`}>{plan.label}</Label>
        </div>
      ))}
    </RadioGroup>
  ),
};

export const Disabled: Story = {
  args: {
    defaultValue: "pro",
    disabled: true,
  },
  render: Default.render,
};
