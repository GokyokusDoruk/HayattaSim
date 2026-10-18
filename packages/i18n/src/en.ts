import type { Messages } from "./tr.js";

export const en: Messages = {
  common: {
    appName: "HayattaSim",
  },
  language: {
    label: "Language",
  },
  auth: {
    login: {
      title: "Sign in",
      submit: "Sign in",
      noAccount: "Don't have an account?",
      toRegister: "Sign up",
    },
    register: {
      title: "Sign up",
      submit: "Create account",
      haveAccount: "Already have an account?",
      toLogin: "Sign in",
      ageConfirm: "I am {{age}} or older",
      privacyNote: "Your name and email stay private; other players only see your character.",
    },
    fields: {
      firstName: "First name",
      lastName: "Last name",
      email: "Email",
      password: "Password",
      passwordHint: "At least {{min}} characters",
    },
    errors: {
      required: "This field is required.",
      invalidEmail: "Enter a valid email address.",
      passwordTooShort: "Password must be at least {{min}} characters.",
      tooLong: "You can write at most {{max}} characters.",
      ageRequired: "You must be at least {{age}} to sign up.",
      emailTaken: "An account with this email already exists.",
      invalidCredentials: "Incorrect email or password.",
      network: "Couldn't reach the server. Check your connection and try again.",
      unknown: "Something went wrong, please try again.",
    },
    logout: "Sign out",
  },
  home: {
    greeting: "Hello, {{name}}!",
    subtitle: "You are signed in. Character creation comes in the next step.",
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
