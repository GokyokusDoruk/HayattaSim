import type { Messages } from "./tr.js";

export const en: Messages = {
  common: {
    appName: "HayattaSim",
  },
  language: {
    label: "Language",
  },
  home: {
    subtitle: "The app skeleton is ready.",
    layoutInfo: "Screen: {{width}} px · {{breakpoint}} layout · {{columns}} columns",
    cards: {
      character: { title: "Character", body: "Character creation arrives in Phase 2." },
      tasks: { title: "Tasks", body: "The task engine arrives in Phase 4." },
      social: { title: "Social", body: "Friends and messages arrive in Phase 6." },
    },
  },
  layout: {
    breakpoint: {
      phone: "phone",
      tablet: "tablet",
      desktop: "desktop",
    },
  },
  notFound: {
    title: "Page not found",
    message: "This page doesn't exist.",
    backHome: "Back to home",
  },
};
