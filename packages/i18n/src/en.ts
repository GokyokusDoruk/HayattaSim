import type { Messages } from "./tr.js";

export const en: Messages = {
  common: {
    appName: "HayattaSim",
    retry: "Try again",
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
    subtitle: "Your character is ready. The rest of the game comes in the next steps.",
    layoutInfo: "Screen: {{width}} px · {{breakpoint}} layout · {{columns}} columns",
    cards: {
      character: { title: "Your character", body: "{{name}} · season {{season}}" },
      tasks: { title: "Tasks", body: "The task engine arrives in Phase 4." },
      social: { title: "Social", body: "Friends and messages arrive in Phase 6." },
    },
  },
  lifeStrip: {
    label: "Life stage",
    age: "Age {{age}}",
    day: "Day {{day}}",
    stage: { childhood: "Childhood", adulthood: "Adulthood", oldAge: "Old age" },
    bonus: {
      childhood: "Tasks {{pct}}% faster",
      adulthood: "Rewards +{{pct}}%",
      oldAge: "Losses −{{pct}}%",
    },
    nextStage: {
      adulthood: "Adulthood in {{days}} d",
      oldAge: "Old age in {{days}} d",
    },
    lastStage: "Final stage",
    seasonLeft: "Season ends in {{days}}d {{hours}}h",
    seasonLeftShort: "Season ends in {{hours}}h {{minutes}}m",
  },
  character: {
    create: {
      title: "Create your character",
      intro:
        "Other players will see you by this name and avatar. The name can't be changed this season.",
      name: "Character name",
      nameHint: "{{min}}–{{max}} characters; letters, digits and spaces",
      avatar: "Avatar",
      submit: "Create character",
    },
    avatars: {
      fox: "Fox",
      panda: "Panda",
      lion: "Lion",
      frog: "Frog",
      octopus: "Octopus",
      owl: "Owl",
      turtle: "Turtle",
      bee: "Bee",
    },
    errors: {
      required: "Enter a name.",
      tooShort: "The name must be at least {{min}} characters.",
      tooLong: "The name can be at most {{max}} characters.",
      invalidCharacters: "Use only letters, digits and single spaces between words.",
      avatarRequired: "Pick an avatar.",
      nameTaken: "Another player has this name this season. Try a different one.",
      characterExists: "You already have a character this season.",
      network: "Couldn't reach the server. Check your connection and try again.",
      unknown: "Something went wrong, please try again.",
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
