import { FormEvent, useEffect, useState } from "react";
import { Form } from "react-bootstrap";
import { useSelector } from "react-redux";
import { useNavigate } from "react-router-dom";
import CustomLoader from "../../../base/Loader/CustomLoader";
import { successNotification } from "../../../base/Notifications/Notifications";
import StandardButton from "../../../base/StandardButton/StandardButton";
import StandardDateInput from "../../../base/StandardDateInput/StandardDateInput";
import StandardInput from "../../../base/StandardInput/StandardInput";
import StandardRadioChips from "../../../base/StandardRadioChips/StandardRadioChips";
import TreeCanvas, { TreeViewData } from "../../../base/TreeCanvas/TreeCanvas";
import { HOME, LOGIN } from "../../../constants/RouteUrls";
import { useAppDispatch } from "../../../redux/HooksRedux";
import { resetCommon } from "../../../redux/CommonAPI/commonSlice";
import {
  createPerson,
  getPerson,
  updatePerson,
} from "../../../redux/UserModule/People/PeopleActions";
import { getTreeView } from "../../../redux/UserModule/TreeView/TreeViewActions";
import { saveOnboarding } from "../../../redux/UserModule/User/UserActions";
import { ConditionalRender } from "../../../utils/helpers";
import {
  dateBodyToForm,
  dateFormError,
  dateFormToBody,
  emptyDateForm,
  GENDER_OPTIONS,
} from "../../../utils/personUtils";
import { IPartialDate } from "../../../redux/UserModule/People/PeopleInterface";
import { clearSession } from "../../../utils/session";
import { PersonValidations } from "../../../utils/validations/PersonValidations";
import { validationFunctions } from "../../../utils/validationsUtils";
import CreateFirstTree from "./CreateFirstTree";
import "./Onboarding.scss";

const STEPS = [
  "Your tree",
  "About you",
  "Parents",
  "Spouse & children",
  "Done",
];
const LIVING = [
  { value: "living", label: "Living" },
  { value: "deceased", label: "Deceased" },
];
const yearOk = (y: string) =>
  !y ||
  (/^\d{4}$/.test(y) &&
    Number(y) >= 1000 &&
    Number(y) <= new Date().getFullYear());

/** `id` + `orig` are set for people already saved, so going Back and Next updates them instead of adding again. */
interface ParentForm {
  id?: string;
  firstName: string;
  lastName: string;
  year: string;
  living: string;
  orig?: any;
}
interface SpouseForm {
  id?: string;
  firstName: string;
  lastName: string;
  orig?: any;
}
interface ChildForm {
  id?: string;
  firstName: string;
  gender: string;
  year: string;
  orig?: any;
}
const emptyParent = (lastName = ""): ParentForm => ({
  firstName: "",
  lastName,
  year: "",
  living: "living",
});
const yearOf = (p: any) =>
  p?.birth?.date?.year ? String(p.birth.date.year) : "";

/** Keeps a saved day/month when only the year is edited here. */
const birthWithYear = (
  orig: any,
  year: string,
): { date: IPartialDate | null } | undefined => {
  if (year === yearOf(orig)) return undefined;
  if (!year) return { date: null };
  const old = orig?.birth?.date;
  return {
    date: old
      ? { ...old, year: Number(year) }
      : { year: Number(year), accuracy: "exact" },
  };
};

/**
 * First-run wizard: name the tree → you → parents → spouse & children → preview.
 * Progress is saved after every step (PUT /users/me/onboarding) so closing the browser resumes here.
 */
const OnboardingWizard = () => {
  const dispatch = useAppDispatch();
  const navigate = useNavigate();
  const user = useSelector((state: any) => state.common.userProfile || null);
  const tree = useSelector((state: any) => state.common.currentTree || null);

  const startStep = tree
    ? Math.min(Math.max(user?.onboarding?.step || 1, 1), 4)
    : 0;
  const [step, setStep] = useState(startStep);
  const [isSaving, setIsSaving] = useState(false);
  const [showError, setShowError] = useState(false);
  // Steps 1–3 load what is already saved before their fields show (see the effect below).
  const [isLoadingStep, setIsLoadingStep] = useState(
    startStep >= 1 && startStep <= 3,
  );

  const nameParts = String(user?.name || "")
    .trim()
    .split(/\s+/);
  // Step 1: you
  const [firstName, setFirstName] = useState(nameParts[0] || "");
  const [lastName, setLastName] = useState(
    nameParts.length > 1 ? nameParts[nameParts.length - 1] : "",
  );
  const [gender, setGender] = useState("");
  const [birthDate, setBirthDate] = useState(emptyDateForm());
  const [birthPlace, setBirthPlace] = useState("");
  // Step 2: parents
  const [father, setFather] = useState<ParentForm>(emptyParent(lastName));
  const [mother, setMother] = useState<ParentForm>(emptyParent());
  // Step 3: spouse & children
  const [spouse, setSpouse] = useState<SpouseForm>({
    firstName: "",
    lastName: "",
  });
  const [children, setChildren] = useState<ChildForm[]>([]);
  // Step 4: preview
  const [preview, setPreview] = useState<TreeViewData | null>(null);

  useEffect(() => {
    if (tree && step === 0) {
      const next = Math.min(Math.max(user?.onboarding?.step || 1, 1), 4);
      setIsLoadingStep(next <= 3);
      setStep(next);
    }
  }, [tree, step, user?.onboarding?.step]);

  /**
   * Every time a step opens, load what is already saved for it, so Back → edit → Next updates
   * the same people (and resuming after closing the browser shows the saved answers).
   */
  useEffect(() => {
    const myId = tree?.myPerson;
    if (step < 1 || step > 3) return;
    if (!myId) {
      setIsLoadingStep(false);
      return;
    }
    let cancelled = false;
    const details = async (id: string) => {
      const r: any = await dispatch(getPerson(id));
      return r?.data?.data?.person;
    };
    const run = async () => {
      setIsLoadingStep(true);
      try {
        const response: any = await dispatch(getPerson(myId));
        const data = response?.data?.data;
        if (cancelled) return;
        const p = data?.person;
        // Always load my details: later steps use my gender (spouse) and last name (father).
        if (p) {
          setFirstName(p.firstName || "");
          setLastName(p.lastName || "");
          setGender(p.gender || "");
          setBirthDate(dateBodyToForm(p.birth?.date));
          setBirthPlace(p.birth?.place || "");
        }
        if (step === 2) {
          const parents = data?.family?.parents || [];
          const toForm = async (
            card: any,
            fallbackLast: string,
          ): Promise<ParentForm> => {
            if (!card) return emptyParent(fallbackLast);
            const d = await details(card._id);
            return {
              id: d._id,
              firstName: d.firstName || "",
              lastName: d.lastName || "",
              year: yearOf(d),
              living: d.isLiving === false ? "deceased" : "living",
              orig: d,
            };
          };
          const f = await toForm(
            parents.find((x: any) => x.gender === "male"),
            p?.lastName || "",
          );
          const m = await toForm(
            parents.find((x: any) => x.gender === "female"),
            "",
          );
          if (cancelled) return;
          setFather(f);
          setMother(m);
        }
        if (step === 3) {
          const partner = data?.family?.partners?.[0];
          const sp = partner ? await details(partner._id) : null;
          const kids: ChildForm[] = [];
          for (const c of data?.family?.children || []) {
            const d = await details(c._id);
            kids.push({
              id: d._id,
              firstName: d.firstName || "",
              gender:
                d.gender === "male" || d.gender === "female" ? d.gender : "",
              year: yearOf(d),
              orig: d,
            });
          }
          if (cancelled) return;
          setSpouse(
            sp
              ? {
                  id: sp._id,
                  firstName: sp.firstName || "",
                  lastName: sp.lastName || "",
                  orig: sp,
                }
              : { firstName: "", lastName: "" },
          );
          setChildren(kids);
        }
      } catch (error) {
        console.error("catch error", error);
      } finally {
        if (!cancelled) setIsLoadingStep(false);
      }
    };
    run();
    return () => {
      cancelled = true;
    };
  }, [step, tree?.myPerson, dispatch]);

  useEffect(() => {
    if (step !== 4) return;
    const run = async () => {
      try {
        const response: any = await dispatch(
          getTreeView({ mode: "family", generations: 3 }),
        );
        setPreview(response?.data?.data || null);
      } catch (error) {
        console.error("catch error", error);
      }
    };
    run();
  }, [step, dispatch]);

  /**
   * Saves the progress first, then opens the step, so leaving right after a step opens still
   * resumes there. The new step's fields stay hidden until its saved answers have loaded, so
   * nothing typed is overwritten by a late load.
   */
  const goTo = async (next: number) => {
    setShowError(false);
    try {
      await dispatch(saveOnboarding({ step: next }));
    } catch (error) {
      // Still move on: the answers themselves are saved; only the resume point may be behind.
      console.error("catch error", error);
    }
    setIsLoadingStep(next >= 1 && next <= 3);
    setStep(next);
  };

  const finish = async () => {
    setIsSaving(true);
    try {
      await dispatch(saveOnboarding({ step: 4, completed: true }));
      navigate(HOME, { replace: true });
    } catch (error) {
      console.error("catch error", error);
    } finally {
      setIsSaving(false);
    }
  };

  const signOut = () => {
    clearSession();
    dispatch(resetCommon());
    navigate(LOGIN);
  };

  // ───────── step handlers ─────────
  const birthError = dateFormError(birthDate, "birth date");

  const saveMe = async (e: FormEvent) => {
    e.preventDefault();
    if (
      !validationFunctions.checkFormValidity(
        { firstName, lastName, gender },
        {
          firstName: PersonValidations.firstName,
          lastName: PersonValidations.lastName,
          gender: PersonValidations.gender,
        },
      ) ||
      birthError
    ) {
      setShowError(true);
      return;
    }
    setIsSaving(true);
    try {
      const body: any = {
        firstName: firstName.trim(),
        lastName: lastName.trim(),
        gender,
        birth: { date: dateFormToBody(birthDate), place: birthPlace.trim() },
      };
      const myId = tree?.myPerson;
      const response: any = myId
        ? await dispatch(updatePerson(myId, body))
        : await dispatch(createPerson({ ...body, isSelf: true }));
      if (response?.status === 200 || response?.status === 201) await goTo(2);
    } catch (error) {
      console.error("catch error", error);
    } finally {
      setIsSaving(false);
    }
  };

  /** Fields of a saved parent that changed in the form (undefined = nothing to save). */
  const parentChanges = (p: ParentForm) => {
    const o = p.orig || {};
    const out: any = {};
    if (p.firstName.trim() !== (o.firstName || ""))
      out.firstName = p.firstName.trim();
    if (p.lastName.trim() !== (o.lastName || ""))
      out.lastName = p.lastName.trim();
    if ((p.living === "living") !== (o.isLiving !== false))
      out.isLiving = p.living === "living";
    const birth = birthWithYear(o, p.year);
    if (birth) out.birth = birth;
    return Object.keys(out).length ? out : undefined;
  };

  const parentBody = (
    p: ParentForm,
    relation: "father" | "mother",
    myId: string,
  ) => ({
    firstName: p.firstName.trim(),
    lastName: p.lastName.trim(),
    gender: relation === "father" ? "male" : "female",
    isLiving: p.living === "living",
    birth: {
      date: p.year ? { year: Number(p.year), accuracy: "exact" } : null,
      place: "",
    },
    relativeOf: { personId: myId, relation },
  });

  // A parent who is already saved keeps a name (remove them from their profile instead).
  const parentNameMissing = (p: ParentForm) => !!p.id && !p.firstName.trim();

  const saveParents = async (e: FormEvent) => {
    e.preventDefault();
    if (
      !yearOk(father.year) ||
      !yearOk(mother.year) ||
      parentNameMissing(father) ||
      parentNameMissing(mother)
    ) {
      setShowError(true);
      return;
    }
    const myId = tree?.myPerson;
    setIsSaving(true);
    try {
      for (const [p, relation] of [
        [father, "father"],
        [mother, "mother"],
      ] as const) {
        if (p.id) {
          const changes = parentChanges(p);
          if (changes) await dispatch(updatePerson(p.id, changes));
        } else if (myId && p.firstName.trim()) {
          await dispatch(createPerson(parentBody(p, relation, myId) as any));
        }
      }
      await goTo(3);
    } catch (error) {
      console.error("catch error", error);
    } finally {
      setIsSaving(false);
    }
  };

  const spouseGender =
    gender === "male" ? "female" : gender === "female" ? "male" : "unknown";
  const childChanges = (c: ChildForm) => {
    const o = c.orig || {};
    const out: any = {};
    if (c.firstName.trim() !== (o.firstName || ""))
      out.firstName = c.firstName.trim();
    if (c.gender && c.gender !== o.gender) out.gender = c.gender;
    const birth = birthWithYear(o, c.year);
    if (birth) out.birth = birth;
    return Object.keys(out).length ? out : undefined;
  };

  const familyInvalid = () =>
    (!!spouse.id && !spouse.firstName.trim()) ||
    children.some(
      (c) =>
        (c.firstName.trim() && !c.gender) ||
        !yearOk(c.year) ||
        (!!c.id && !c.firstName.trim()),
    );

  const saveFamily = async (e: FormEvent) => {
    e.preventDefault();
    if (familyInvalid()) {
      setShowError(true);
      return;
    }
    const myId = tree?.myPerson;
    setIsSaving(true);
    try {
      let spouseId: string | null = spouse.id || null;
      if (spouse.id) {
        const changes: any = {};
        if (spouse.firstName.trim() !== (spouse.orig?.firstName || ""))
          changes.firstName = spouse.firstName.trim();
        if (spouse.lastName.trim() !== (spouse.orig?.lastName || ""))
          changes.lastName = spouse.lastName.trim();
        if (Object.keys(changes).length)
          await dispatch(updatePerson(spouse.id, changes));
      } else if (myId && spouse.firstName.trim()) {
        const response: any = await dispatch(
          createPerson({
            firstName: spouse.firstName.trim(),
            lastName: spouse.lastName.trim(),
            gender: spouseGender as any,
            relativeOf: {
              personId: myId,
              relation: "spouse",
              status: "married",
            },
          }),
        );
        spouseId = response?.data?.data?._id || null;
      }
      for (const child of children) {
        if (child.id) {
          const changes = childChanges(child);
          if (changes) await dispatch(updatePerson(child.id, changes));
        } else if (child.firstName.trim()) {
          await dispatch(
            createPerson({
              firstName: child.firstName.trim(),
              gender: child.gender as any,
              birth: {
                date: child.year
                  ? { year: Number(child.year), accuracy: "exact" }
                  : null,
                place: "",
              },
              relativeOf: {
                personId: myId,
                relation: child.gender === "female" ? "daughter" : "son",
                otherParentId: spouseId,
              },
            }),
          );
        }
      }
      successNotification("Your family is in the tree.");
      await goTo(4);
    } catch (error) {
      console.error("catch error", error);
    } finally {
      setIsSaving(false);
    }
  };

  const ParentFields = ({
    who,
    value,
    set,
  }: {
    who: "Father" | "Mother";
    value: ParentForm;
    set: (v: ParentForm) => void;
  }) => (
    <fieldset className="parent_block">
      <legend className="h6">{who}</legend>
      <div className="row g-2">
        <div className="col-sm-6">
          <StandardInput
            label={`${who}'s first name`}
            name={`${who}_first`}
            value={value.firstName}
            onChange={(v) => set({ ...value, firstName: v })}
          />
          <ConditionalRender condition={showError && parentNameMissing(value)}>
            <div className="invalid-feedback d-block">
              First name is required. To remove this parent, open their profile.
            </div>
          </ConditionalRender>
        </div>
        <div className="col-sm-6">
          <StandardInput
            label={`${who}'s last name`}
            name={`${who}_last`}
            value={value.lastName}
            onChange={(v) => set({ ...value, lastName: v })}
          />
        </div>
        <div className="col-sm-5">
          <StandardInput
            label="Birth year (optional)"
            name={`${who}_year`}
            value={value.year}
            onChange={(v) =>
              set({ ...value, year: v.replace(/\D/g, "").slice(0, 4) })
            }
          />
          <ConditionalRender condition={showError && !yearOk(value.year)}>
            <div className="invalid-feedback d-block">
              Enter a 4-digit year that is not in the future.
            </div>
          </ConditionalRender>
        </div>
        <div className="col-sm-7">
          <StandardRadioChips
            label="Status"
            name={`${who}_living`}
            value={value.living}
            options={LIVING}
            onChange={(v) => set({ ...value, living: v })}
          />
        </div>
      </div>
    </fieldset>
  );

  const Actions = ({
    next = "Next",
    back = true,
  }: {
    next?: string;
    back?: boolean;
  }) => (
    <div className="d-flex gap-2 mt-3">
      <ConditionalRender condition={back}>
        <StandardButton
          label="Back"
          variant="outline-secondary"
          onClick={() => goTo(step - 1)}
          disabled={isSaving}
        />
      </ConditionalRender>
      <StandardButton
        type="submit"
        label={next}
        isLoading={isSaving}
        className="ms-auto px-4"
      />
    </div>
  );

  return (
    <div id="onboarding_screen" className="container py-4">
      <div className="d-flex align-items-center mb-3 onboarding_top">
        <div className="fw-bold fs-5 d-flex align-items-center gap-2">
          <img src="/images/logo.svg" alt="" width={26} height={26} />
          FamilyTree
        </div>
        <div className="ms-auto d-flex gap-2">
          <ConditionalRender condition={tree && step < 4}>
            <button type="button" className="btn btn-link" onClick={finish}>
              Skip for now
            </button>
          </ConditionalRender>
          <button type="button" className="btn btn-link" onClick={signOut}>
            Sign out
          </button>
        </div>
      </div>

      <ol
        className="wizard_steps list-unstyled d-flex gap-2 onboarding_top"
        aria-label="Setup progress"
      >
        {STEPS.map((label, i) => (
          <li
            key={label}
            className={i === step ? "current" : i < step ? "done" : ""}
            aria-current={i === step ? "step" : undefined}
          >
            <span className="step_num">{i < step ? "✓" : i + 1}</span>
            <span className="step_label">{label}</span>
          </li>
        ))}
      </ol>

      <ConditionalRender condition={step === 0}>
        <CreateFirstTree />
      </ConditionalRender>

      <ConditionalRender condition={step === 1}>
        <div className="ft_box onboarding_card mx-auto">
          <h1 className="h3">About you</h1>
          <p className="text-muted">
            You'll be the starting point of the tree.
          </p>
          <Form
            noValidate
            autoComplete="off"
            onSubmit={saveMe}
            className="d-flex flex-column gap-3"
          >
            <ConditionalRender condition={isLoadingStep}>
              <CustomLoader label="Loading…" />
            </ConditionalRender>
            <ConditionalRender condition={!isLoadingStep}>
              <div className="row g-3">
                <div className="col-sm-6">
                  <StandardInput
                    label="First name"
                    name="me_first"
                    value={firstName}
                    onChange={setFirstName}
                    showError={showError}
                    validations={PersonValidations.firstName}
                    autoFocus
                  />
                </div>
                <div className="col-sm-6">
                  <StandardInput
                    label="Last name"
                    name="me_last"
                    value={lastName}
                    onChange={setLastName}
                    showError={showError}
                    validations={PersonValidations.lastName}
                  />
                </div>
              </div>
              <StandardRadioChips
                label="Gender"
                name="me_gender"
                value={gender}
                options={GENDER_OPTIONS}
                onChange={setGender}
                error={showError && !gender ? "Choose a gender" : ""}
              />
              <StandardDateInput
                label="Birth date (optional)"
                name="me_birth"
                value={birthDate}
                onChange={setBirthDate}
                error={showError ? birthError : ""}
              />
              <StandardInput
                label="Birth place (optional)"
                name="me_birth_place"
                value={birthPlace}
                onChange={setBirthPlace}
              />
            </ConditionalRender>
            {Actions({ back: false })}
          </Form>
        </div>
      </ConditionalRender>

      <ConditionalRender condition={step === 2}>
        <div className="ft_box onboarding_card wide mx-auto">
          <h1 className="h3">Your parents</h1>
          <p className="text-muted">
            Add what you know. Leave a name empty to skip that parent.
          </p>
          <Form
            noValidate
            autoComplete="off"
            onSubmit={saveParents}
            className="d-flex flex-column gap-3"
          >
            <ConditionalRender condition={isLoadingStep}>
              <CustomLoader label="Loading…" />
            </ConditionalRender>
            <ConditionalRender condition={!isLoadingStep}>
              <ConditionalRender condition={father.id || mother.id}>
                <div className="small text-muted">
                  Changes you make here update the parents you already added.
                </div>
              </ConditionalRender>
              {ParentFields({ who: "Father", value: father, set: setFather })}
              {ParentFields({ who: "Mother", value: mother, set: setMother })}
            </ConditionalRender>
            {Actions({})}
          </Form>
        </div>
      </ConditionalRender>

      <ConditionalRender condition={step === 3}>
        <div className="ft_box onboarding_card wide mx-auto">
          <h1 className="h3">Spouse &amp; children</h1>
          <p className="text-muted">Skip anything that doesn't apply.</p>
          <Form
            noValidate
            autoComplete="off"
            onSubmit={saveFamily}
            className="d-flex flex-column gap-3"
          >
            <ConditionalRender condition={isLoadingStep}>
              <CustomLoader label="Loading…" />
            </ConditionalRender>
            <ConditionalRender condition={!isLoadingStep}>
              <div className="row g-2">
                <div className="col-sm-6">
                  <StandardInput
                    label="Spouse's first name"
                    name="spouse_first"
                    value={spouse.firstName}
                    onChange={(v) =>
                      setSpouse((sp) => ({ ...sp, firstName: v }))
                    }
                  />
                  <ConditionalRender
                    condition={
                      showError && spouse.id && !spouse.firstName.trim()
                    }
                  >
                    <div className="invalid-feedback d-block">
                      First name is required. To remove your spouse, open their
                      profile.
                    </div>
                  </ConditionalRender>
                </div>
                <div className="col-sm-6">
                  <StandardInput
                    label="Spouse's last name"
                    name="spouse_last"
                    value={spouse.lastName}
                    onChange={(v) =>
                      setSpouse((sp) => ({ ...sp, lastName: v }))
                    }
                  />
                </div>
              </div>
              <div>
                <div className="h6">Children</div>
                {children.map((c, i) => (
                  <div
                    className="row g-2 align-items-end mb-2 child_row"
                    key={i}
                  >
                    <div className="col-sm-5">
                      <StandardInput
                        label={`Child ${i + 1} first name`}
                        name={`child_${i}_first`}
                        value={c.firstName}
                        onChange={(v) =>
                          setChildren((all) =>
                            all.map((x, j) =>
                              j === i ? { ...x, firstName: v } : x,
                            ),
                          )
                        }
                      />
                    </div>
                    <div className="col-sm-4">
                      <StandardRadioChips
                        label="Son or daughter"
                        name={`child_${i}_gender`}
                        value={c.gender}
                        options={[
                          { value: "male", label: "Son" },
                          { value: "female", label: "Daughter" },
                        ]}
                        onChange={(v) =>
                          setChildren((all) =>
                            all.map((x, j) =>
                              j === i ? { ...x, gender: v } : x,
                            ),
                          )
                        }
                        error={
                          showError && c.firstName.trim() && !c.gender
                            ? "Choose one"
                            : ""
                        }
                      />
                    </div>
                    <div className="col-sm-2">
                      <StandardInput
                        label="Born"
                        name={`child_${i}_year`}
                        value={c.year}
                        onChange={(v) =>
                          setChildren((all) =>
                            all.map((x, j) =>
                              j === i
                                ? {
                                    ...x,
                                    year: v.replace(/\D/g, "").slice(0, 4),
                                  }
                                : x,
                            ),
                          )
                        }
                      />
                    </div>
                    <div className="col-sm-1">
                      {/* Saved children are removed from their profile (moves them to the bin), not from here. */}
                      <ConditionalRender condition={!c.id}>
                        <button
                          type="button"
                          className="btn btn-link text-muted"
                          aria-label={`Remove child ${i + 1}`}
                          onClick={() =>
                            setChildren((all) => all.filter((_, j) => j !== i))
                          }
                        >
                          ×
                        </button>
                      </ConditionalRender>
                    </div>
                    <ConditionalRender
                      condition={showError && c.id && !c.firstName.trim()}
                    >
                      <div className="col-12 invalid-feedback d-block mt-0">
                        First name is required. To remove this child, open their
                        profile.
                      </div>
                    </ConditionalRender>
                  </div>
                ))}
                <button
                  type="button"
                  className="btn btn-link px-0"
                  onClick={() =>
                    setChildren((all) => [
                      ...all,
                      { firstName: "", gender: "", year: "" },
                    ])
                  }
                >
                  + Add a child
                </button>
              </div>
            </ConditionalRender>
            {Actions({})}
          </Form>
        </div>
      </ConditionalRender>

      <ConditionalRender condition={step === 4}>
        <div className="ft_box onboarding_card wide mx-auto">
          <h1 className="h3">Your family tree is ready</h1>
          <p className="text-muted">
            You can keep adding grandparents, brothers, sisters and cousins from
            the tree.
          </p>
          <ConditionalRender condition={preview && preview.nodes.length}>
            <TreeCanvas
              data={preview as TreeViewData}
              interactive={false}
              height={320}
              label="Your tree so far"
            />
          </ConditionalRender>
          <div className="d-flex gap-2 mt-3">
            <StandardButton
              label="Back"
              variant="outline-secondary"
              onClick={() => goTo(3)}
            />
            <StandardButton
              label="Go to my family tree"
              isLoading={isSaving}
              onClick={finish}
              className="ms-auto px-4"
            />
          </div>
        </div>
      </ConditionalRender>
    </div>
  );
};

export default OnboardingWizard;
