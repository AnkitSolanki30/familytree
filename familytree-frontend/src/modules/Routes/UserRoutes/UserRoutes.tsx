import { ReactElement } from "react";
import {
  HOME,
  ONBOARDING,
  PEOPLE_BOARD,
  PERSON_FORM_ADD,
  PERSON_FORM_EDIT,
  PERSON_PROFILE,
  SETTINGS,
  TREE_VIEW,
} from "../../../constants/RouteUrls";
import { PEOPLE_CREATE, PEOPLE_EDIT, PEOPLE_VIEW } from "../../../constants/RolesPermission";
import HomeBoard from "../../UserModule/Home/HomeBoard";
import OnboardingWizard from "../../UserModule/Onboarding/OnboardingWizard";
import PeopleBoard from "../../UserModule/People/PeopleBoard";
import PersonForm from "../../UserModule/Person/PersonForm";
import PersonProfile from "../../UserModule/Person/PersonProfile";
import SettingsBoard from "../../UserModule/Settings/SettingsBoard";
import TreeView from "../../UserModule/TreeView/TreeView";

export interface AppRoute {
  path: string;
  element: ReactElement;
  /** Permission string the current tree role must have (from RolesPermission.ts). */
  permission?: string;
}

/** Signed-in routes (rendered inside AppLayout). Static paths come before ":param" paths. */
export const userRoutes: AppRoute[] = [
  { path: ONBOARDING, element: <OnboardingWizard /> },
  { path: HOME, element: <HomeBoard /> },
  { path: TREE_VIEW, element: <TreeView />, permission: PEOPLE_VIEW },
  { path: PEOPLE_BOARD, element: <PeopleBoard />, permission: PEOPLE_VIEW },
  { path: PERSON_FORM_ADD, element: <PersonForm />, permission: PEOPLE_CREATE },
  { path: PERSON_FORM_EDIT, element: <PersonForm />, permission: PEOPLE_EDIT },
  { path: PERSON_PROFILE, element: <PersonProfile />, permission: PEOPLE_VIEW },
  { path: SETTINGS, element: <SettingsBoard /> },
];
