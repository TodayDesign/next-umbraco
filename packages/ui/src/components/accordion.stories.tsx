import type { Meta, StoryObj } from "@storybook/react-vite";

import {
  Accordion,
  AccordionContent,
  AccordionItem,
  AccordionTrigger,
} from "./accordion";

const meta = {
  component: Accordion,
  parameters: {
    layout: "centered",
  },
  tags: ["autodocs"],
  title: "Components/Accordion",
} satisfies Meta<typeof Accordion>;

export default meta;
type Story = StoryObj<typeof meta>;

const items = [
  {
    content:
      "Yes. It adheres to the WAI-ARIA design pattern for disclosure widgets.",
    title: "Is it accessible?",
    value: "accessibility",
  },
  {
    content: "Yes. It comes with default styles that match the other Nova UI.",
    title: "Is it styled?",
    value: "styling",
  },
  {
    content: "Yes. It is animated by default, but you can disable it.",
    title: "Is it animated?",
    value: "animation",
  },
];

export const Default: Story = {
  args: {
    defaultValue: ["accessibility"],
  },
  render: (args) => (
    <Accordion {...args} className="w-80">
      {items.map((item) => (
        <AccordionItem key={item.value} value={item.value}>
          <AccordionTrigger>{item.title}</AccordionTrigger>
          <AccordionContent>{item.content}</AccordionContent>
        </AccordionItem>
      ))}
    </Accordion>
  ),
};

export const SingleItemOpen: Story = {
  args: {
    defaultValue: ["accessibility"],
    multiple: false,
  },
  render: Default.render,
};
