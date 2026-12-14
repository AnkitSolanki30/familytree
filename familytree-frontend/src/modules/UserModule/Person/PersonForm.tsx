import { FormEvent, useEffect, useMemo, useRef, useState } from "react";
import { Form } from "react-bootstrap";
import StandardCheckbox from "../../../base/StandardCheckbox/StandardCheckbox";
import { useSelector } from "react-redux";
import {
  Link,
  useNavigate,
  useParams,
  useSearchParams,
} from "react-router-dom";
import CustomLoader from "../../../base/Loader/CustomLoader";
import {
  infoNotification,
  successNotification,
} from "../../../base/Notifications/Notifications";
import StandardButton from "../../../base/StandardButton/StandardButton";
import StandardDateInput from "../../../base/StandardDateInput/StandardDateInput";
import StandardInput from "../../../base/StandardInput/StandardInput";
import StandardRadioChips from "../../../base/StandardRadioChips/StandardRadioChips";
import StandardSelect from "../../../base/StandardSelect/StandardSelect";
import StandardTextarea from "../../../base/StandardTextarea/StandardTextarea";
import {
  PEOPLE_BOARD,
  PERSON_FORM_ADD,
  PERSON_PROFILE,
  buildUrl,
} from "../../../constants/RouteUrls";
import { useAppDispatch } from "../../../redux/HooksRedux";
import {
  createPerson,
  getPerson,
  peopleSuggestions,
  updatePerson,
} from "../../../redux/UserModule/People/PeopleActions";
import {
  IPersonBody,
  IWarning,
  Relation,
} from "../../../redux/UserModule/People/PeopleInterface";
import { ConditionalRender } from "../../../utils/helpers";
import {
  dateBodyToForm,
  dateFormError,
  dateFormToBody,
  emptyDateForm,
  GENDER_OPTIONS,
  genderForRelation,
  LINK_TYPE_OPTIONS,
  PARTNERSHIP_STATUS_OPTIONS,
  RELATION_OPTIONS,
} from "../../../utils/personUtils";
import { PersonValidations } from "../../../utils/validations/PersonValidations";
import { validationFunctions } from "../../../utils/validationsUtils";
import "./Person.scss";

const CULTURE = [
  { key: "gotra", label: "Gotra" },
  { key: "kuldevi", label: "Kuldevi / Kuldevta" },
  { key: "nativePlace", label: "Native place" },
  { key: "community", label: "Community" },
  { key: "religion", label: "Religion" },
  { key: "occupation", label: "Occupation" },
] as const;

type CultureKey = (typeof CULTURE)[number]["key"];

const LIVING_OPTIONS = [
  { value: "living", label: "Living" },
  { value: "deceased", label: "Deceased" },
];

/** Add a person (optionally as a relative of someone) or edit one. Page: /app/people/add and /app/people/:id/edit. */
const PersonForm = () => {
  const dispatch = useAppDispatch();
  const navigate = useNavigate();
  const { personId } = useParams();
  const [params] = useSearchParams();
  const isEdit = !!personId;
  const relativeOf = params.get("relativeOf") || "";
  const isSelf = params.get("isSelf") === "1";
  const tree = useSelector((state: any) => state.common.currentTree || null);

  const [isLoading, setIsLoading] = useState(isEdit || !!relativeOf);
  const [isSaving, setIsSaving] = useState<"" | "save" | "another">("");
  const [showError, setShowError] = useState(false);
  const [anchor, setAnchor] = useState<any>(null);
  const [suggestions, setSuggestions] = useState<Record<string, string[]>>({});

  // Relationship
  const [relation, setRelation] = useState<string>(
    params.get("relation") || "",
  );
  const [otherParentId, setOtherParentId] = useState("");
  const [linkType, setLinkType] = useState("biological");
  const [partnerStatus, setPartnerStatus] = useState("married");
  // Name
  const [firstName, setFirstName] = useState("");
  const [nameUnknown, setNameUnknown] = useState(false);
  const [middleName, setMiddleName] = useState("");
  const [lastName, setLastName] = useState("");
  const [regionalName, setRegionalName] = useState("");
  const [nickname, setNickname] = useState("");
  const [gender, setGender] = useState("");
  const genderTouched = useRef(false);
  const lastNameTouched = useRef(false);
  // Birth & death
  const [living, setLiving] = useState("living");
  const [isFamilyFriend, setIsFamilyFriend] = useState(
    params.get("friend") === "1",
  );
  const [birthDate, setBirthDate] = useState(emptyDateForm());
  const [birthPlace, setBirthPlace] = useState("");
  const [deathDate, setDeathDate] = useState(emptyDateForm());
  const [deathPlace, setDeathPlace] = useState("");
  const [finalRestPlace, setFinalRestPlace] = useState("");
  // Culture, contact, notes
  const [culture, setCulture] = useState<Record<CultureKey, string>>({
    gotra: "",
    kuldevi: "",
    nativePlace: "",
    community: "",
    religion: "",
    occupation: "",
  });
  const [phone, setPhone] = useState("");
  const [email, setEmail] = useState("");
  const [notes, setNotes] = useState("");

  const anchorName = anchor?.person?.name || "";

  /**
   * Loads the person we are adding a relative to (their spouses, co-parents…). Called again after
   * "Save & add another", so a spouse saved a moment ago is offered as the other parent.
   */
  const loadAnchor = async () => {
    const response: any = await dispatch(getPerson(relativeOf));
    const data = response?.data?.data;
    setAnchor(data);
    // Default other parent: the one current spouse; otherwise the one person already parent of their children.
    const current = (data?.family?.partners || []).filter(
      (p: any) => !["divorced", "separated"].includes(p.status),
    );
    const coParents = data?.family?.coParents || [];
    if (current.length === 1) setOtherParentId(current[0]._id);
    else if (!current.length && coParents.length === 1)
      setOtherParentId(coParents[0]._id);
    else setOtherParentId("");
  };

  useEffect(() => {
    const load = async () => {
      try {
        const s: any = await dispatch(peopleSuggestions());
        setSuggestions(s?.data?.data || {});
      } catch (error) {
        console.error("catch error", error);
      }
      if (!isEdit && !relativeOf) return;
      setIsLoading(true);
      try {
        if (isEdit) {
          const response: any = await dispatch(getPerson(personId as string));
          fill(response?.data?.data?.person);
        } else {
          await loadAnchor();
        }
      } catch (error) {
        console.error("catch error", error);
      } finally {
        setIsLoading(false);
      }
    };
    load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [personId, relativeOf]);

  // Relation chip changes the default gender and last name (until the user changes them).
  useEffect(() => {
    if (!relation || !anchor) return;
    const g = genderForRelation(relation, anchor.person?.gender);
    if (!genderTouched.current && g) setGender(g);
    if (!lastNameTouched.current) {
      const fatherSide = ["father", "brother", "sister"].includes(relation);
      const child = ["son", "daughter"].includes(relation);
      const otherParent = [
        ...(anchor.family?.partners || []),
        ...(anchor.family?.coParents || []),
      ].find((p: any) => p._id === otherParentId);
      const fatherLast =
        anchor.person?.gender === "male"
          ? anchor.person?.lastName
          : otherParent?.gender === "male"
            ? otherParent?.name?.split(" ").slice(-1)[0]
            : anchor.person?.lastName;
      setLastName(
        fatherSide
          ? anchor.person?.lastName || ""
          : child
            ? fatherLast || ""
            : "",
      );
    }
  }, [relation, anchor, otherParentId]);

  const fill = (p: any) => {
    if (!p) return;
    setNameUnknown(!!p.nameUnknown);
    setFirstName(p.nameUnknown ? "" : p.firstName || "");
    setMiddleName(p.middleName || "");
    setLastName(p.lastName || "");
    setRegionalName(p.regionalName || "");
    setNickname(p.nickname || "");
    setGender(p.gender || "");
    setLiving(p.isLiving === false ? "deceased" : "living");
    setIsFamilyFriend(!!p.isFamilyFriend);
    setBirthDate(dateBodyToForm(p.birth?.date));
    setBirthPlace(p.birth?.place || "");
    setDeathDate(dateBodyToForm(p.death?.date));
    setDeathPlace(p.death?.place || "");
    setFinalRestPlace(p.death?.finalRestPlace || "");
    setCulture({
      gotra: p.gotra || "",
      kuldevi: p.kuldevi || "",
      nativePlace: p.nativePlace || "",
      community: p.community || "",
      religion: p.religion || "",
      occupation: p.occupation || "",
    });
    setPhone(p.phone || "");
    setEmail(p.email || "");
    setNotes(p.notes || "");
  };

  const resetForAnother = () => {
    setFirstName("");
    setNameUnknown(false);
    setMiddleName("");
    setRegionalName("");
    setNickname("");
    setBirthDate(emptyDateForm());
    setBirthPlace("");
    setDeathDate(emptyDateForm());
    setDeathPlace("");
    setFinalRestPlace("");
    setLiving("living");
    setPhone("");
    setEmail("");
    setNotes("");
    setShowError(false);
    genderTouched.current = false;
    // The next person gets the default last name for their relation (not the one typed for the previous person).
    lastNameTouched.current = false;
    setLastName("");
    window.scrollTo?.(0, 0);
  };

  const birthError = dateFormError(birthDate, "birth date");
  const deathError =
    living === "deceased" ? dateFormError(deathDate, "death date") : "";
  const relationError =
    relativeOf && !isEdit && !relation
      ? "Choose how this person is related"
      : "";

  const values = {
    firstName,
    middleName,
    lastName,
    regionalName,
    nickname,
    gender,
    birthPlace,
    deathPlace,
    finalRestPlace,
    ...culture,
    phone,
    email,
    notes,
  };

  // No first name is needed when the name is not remembered.
  const rules = nameUnknown
    ? { ...PersonValidations, firstName: [] }
    : PersonValidations;

  const body = (): IPersonBody => {
    const out: IPersonBody = {
      firstName: nameUnknown ? "" : firstName.trim(),
      nameUnknown,
      middleName: middleName.trim(),
      lastName: lastName.trim(),
      regionalName: regionalName.trim(),
      nickname: nickname.trim(),
      gender: gender as any,
      isLiving: living === "living",
      birth: { date: dateFormToBody(birthDate), place: birthPlace.trim() },
      ...culture,
      phone: phone.trim(),
      email: email.trim(),
      notes,
    };
    if (living === "deceased")
      out.death = {
        date: dateFormToBody(deathDate),
        place: deathPlace.trim(),
        finalRestPlace: finalRestPlace.trim(),
      };
    else out.death = { date: null, place: "", finalRestPlace: "" };
    // A "Friend of" someone is always a family friend (the server sets it); otherwise send the checkbox.
    if (isEdit || !relativeOf) out.isFamilyFriend = isFamilyFriend;
    if (!isEdit && relativeOf && relation) {
      out.relativeOf = { personId: relativeOf, relation: relation as Relation };
      if (["son", "daughter"].includes(relation))
        out.relativeOf.otherParentId = otherParentId || null;
      if (relation === "spouse") out.relativeOf.status = partnerStatus;
      else if (relation !== "friend") out.relativeOf.linkType = linkType;
    }
    if (!isEdit && isSelf) out.isSelf = true;
    return out;
  };

  const showWarnings = (warnings: IWarning[] = []) =>
    warnings.forEach((w) => infoNotification(w.message));

  const save = async (another: boolean) => {
    if (
      !validationFunctions.checkFormValidity(values, rules) ||
      birthError ||
      deathError ||
      relationError
    ) {
      setShowError(true);
      return;
    }
    setIsSaving(another ? "another" : "save");
    try {
      const response: any = isEdit
        ? await dispatch(updatePerson(personId as string, body()))
        : await dispatch(createPerson(body()));
      if (response?.status === 200 || response?.status === 201) {
        successNotification(response?.data?.msg);
        showWarnings(response?.data?.warnings);
        if (another) {
          resetForAnother();
          // Refresh the relative's family: e.g. the spouse just saved becomes the other parent for the next child.
          await loadAnchor().catch((error) =>
            console.error("catch error", error),
          );
        } else
          navigate(
            buildUrl(PERSON_PROFILE, {
              personId: isEdit ? (personId as string) : response.data.data._id,
            }),
          );
      }
    } catch (error) {
      console.error("catch error", error);
    } finally {
      setIsSaving("");
    }
  };

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    save(false);
  };

  const otherParentOptions = useMemo(() => {
    const partners = anchor?.family?.partners || [];
    const coParents = anchor?.family?.coParents || [];
    return [
      ...partners.map((p: any) => ({
        value: p._id,
        label: ["divorced", "separated"].includes(p.status)
          ? `${p.name} (${p.status})`
          : p.name,
      })),
      ...coParents.map((p: any) => ({
        value: p._id,
        label: `${p.name} (parent of ${p.sharedChildren} of their children)`,
      })),
      { value: "", label: "Unknown / not in tree" },
    ];
  }, [anchor]);
  const noOtherParents = otherParentOptions.length === 1;
  const cancelTo = isEdit
    ? buildUrl(PERSON_PROFILE, { personId: personId as string })
    : relativeOf
      ? buildUrl(PERSON_PROFILE, { personId: relativeOf })
      : PEOPLE_BOARD;
  const title = isEdit
    ? `Edit ${firstName || "person"}`
    : isSelf
      ? "Add yourself"
      : relativeOf
        ? "Add a relative or friend"
        : "Add a person";

  if (isLoading) return <CustomLoader label="Loading…" />;

  return (
    <div id="person_form_screen" className="person_form_page">
      <div className="d-flex align-items-center mb-3">
        <div>
          <h1 className="h3 mb-1">{title}</h1>
          <ConditionalRender condition={anchorName}>
            <div className="text-muted">Relative of {anchorName}</div>
          </ConditionalRender>
          <ConditionalRender condition={!isEdit && !relativeOf && !isSelf}>
            <div className="text-muted">
              This person won't be linked to anyone yet. You can link them from
              their profile or the tree.
            </div>
          </ConditionalRender>
        </div>
      </div>

      <Form
        noValidate
        autoComplete="off"
        onSubmit={handleSubmit}
        className="d-flex flex-column gap-3"
      >
        <ConditionalRender condition={!isEdit && relativeOf}>
          <section
            className="ft_box form_section"
            aria-labelledby="sec_relationship"
          >
            <h2 className="h6" id="sec_relationship">
              Relationship
            </h2>
            <StandardRadioChips
              label={`This person is ${anchorName}'s…`}
              name="relation"
              value={relation}
              options={RELATION_OPTIONS}
              onChange={setRelation}
              error={showError ? relationError : ""}
            />
            <div className="row g-3 mt-1">
              <ConditionalRender
                condition={["son", "daughter"].includes(relation)}
              >
                <div className="col-md-6">
                  <StandardSelect
                    label="Other parent"
                    name="other_parent"
                    value={otherParentId}
                    options={otherParentOptions}
                    onChange={setOtherParentId}
                  />
                  <ConditionalRender condition={noOtherParents}>
                    <div
                      className="small text-muted mt-1"
                      data-testid="no-spouse-hint"
                    >
                      {anchorName} has no spouse in the tree yet.{" "}
                      <Link
                        to={`${PERSON_FORM_ADD}?relativeOf=${relativeOf}&relation=spouse`}
                      >
                        Add a spouse first
                      </Link>
                      , or link one from their profile.
                    </div>
                  </ConditionalRender>
                </div>
              </ConditionalRender>
              <ConditionalRender
                condition={
                  relation && relation !== "spouse" && relation !== "friend"
                }
              >
                <div className="col-md-6">
                  <StandardSelect
                    label="Relationship type"
                    name="link_type"
                    value={linkType}
                    options={LINK_TYPE_OPTIONS}
                    onChange={setLinkType}
                  />
                </div>
              </ConditionalRender>
              <ConditionalRender condition={relation === "friend"}>
                <div className="col-12 small text-muted">
                  They will be added as a family friend: listed beside the tree,
                  not in it, and shown as {anchorName}'s friend.
                </div>
              </ConditionalRender>
              <ConditionalRender condition={relation === "spouse"}>
                <div className="col-md-6">
                  <StandardSelect
                    label="Status"
                    name="partner_status"
                    value={partnerStatus}
                    options={PARTNERSHIP_STATUS_OPTIONS}
                    onChange={setPartnerStatus}
                  />
                </div>
              </ConditionalRender>
            </div>
          </section>
        </ConditionalRender>

        <section className="ft_box form_section" aria-labelledby="sec_name">
          <h2 className="h6" id="sec_name">
            Name
          </h2>
          <div className="row g-3">
            <div className="col-md-4">
              <StandardInput
                label="First name"
                disabled={nameUnknown}
                placeholder={nameUnknown ? "Saved as Unknown" : undefined}
                name="first_name"
                value={nameUnknown ? "" : firstName}
                onChange={setFirstName}
                showError={showError}
                validations={rules.firstName}
                autoFocus
                maxLength={60}
              />
              <StandardCheckbox
                label="I don't remember the name"
                name="name_unknown"
                checked={nameUnknown}
                onChange={(checked) => {
                  setNameUnknown(checked);
                  if (checked) setFirstName("");
                }}
                className="mt-1 small"
              />
            </div>
            <div className="col-md-4">
              <StandardInput
                label="Middle name"
                name="middle_name"
                value={middleName}
                onChange={setMiddleName}
                showError={showError}
                validations={PersonValidations.middleName}
                maxLength={60}
              />
            </div>
            <div className="col-md-4">
              <StandardInput
                label="Last name"
                name="last_name"
                value={lastName}
                onChange={(v) => {
                  lastNameTouched.current = true;
                  setLastName(v);
                }}
                showError={showError}
                validations={PersonValidations.lastName}
                maxLength={60}
              />
            </div>
            <div className="col-md-6">
              <StandardInput
                label="Name in regional script (e.g. Hindi)"
                name="regional_name"
                value={regionalName}
                onChange={setRegionalName}
                showError={showError}
                validations={PersonValidations.regionalName}
                maxLength={120}
              />
            </div>
            <div className="col-md-6">
              <StandardInput
                label="Nickname / pet name"
                name="nickname"
                value={nickname}
                onChange={setNickname}
                showError={showError}
                validations={PersonValidations.nickname}
                maxLength={40}
              />
            </div>
            <ConditionalRender condition={isEdit || !relativeOf}>
              <div className="col-12">
                <StandardCheckbox
                  label="Family friend (not a relative) — shown beside the tree, not in it"
                  name="is_family_friend"
                  checked={isFamilyFriend}
                  onChange={setIsFamilyFriend}
                />
              </div>
            </ConditionalRender>
            <div className="col-12">
              <StandardRadioChips
                label="Gender"
                name="gender"
                value={gender}
                options={GENDER_OPTIONS}
                onChange={(v) => {
                  genderTouched.current = true;
                  setGender(v);
                }}
                error={showError && !gender ? "Choose a gender" : ""}
              />
            </div>
          </div>
        </section>

        <section className="ft_box form_section" aria-labelledby="sec_life">
          <h2 className="h6" id="sec_life">
            Birth &amp; death
          </h2>
          <StandardRadioChips
            label="Status"
            name="living"
            value={living}
            options={LIVING_OPTIONS}
            onChange={setLiving}
          />
          <div className="row g-3 mt-1">
            <div className="col-lg-7">
              <StandardDateInput
                label="Birth date"
                name="birth_date"
                value={birthDate}
                onChange={setBirthDate}
                error={showError ? birthError : ""}
              />
            </div>
            <div className="col-lg-5">
              <StandardInput
                label="Birth place"
                name="birth_place"
                value={birthPlace}
                onChange={setBirthPlace}
                showError={showError}
                validations={PersonValidations.birthPlace}
              />
            </div>
            <ConditionalRender condition={living === "deceased"}>
              <div className="col-lg-7">
                <StandardDateInput
                  label="Death date"
                  name="death_date"
                  value={deathDate}
                  onChange={setDeathDate}
                  error={showError ? deathError : ""}
                />
              </div>
              <div className="col-lg-5">
                <StandardInput
                  label="Death place"
                  name="death_place"
                  value={deathPlace}
                  onChange={setDeathPlace}
                  showError={showError}
                  validations={PersonValidations.deathPlace}
                />
              </div>
              <div className="col-lg-5">
                <StandardInput
                  label="Final resting place"
                  name="final_rest_place"
                  value={finalRestPlace}
                  onChange={setFinalRestPlace}
                  showError={showError}
                  validations={PersonValidations.finalRestPlace}
                />
              </div>
            </ConditionalRender>
          </div>
        </section>

        <section className="ft_box form_section" aria-labelledby="sec_culture">
          <h2 className="h6" id="sec_culture">
            Family &amp; culture
          </h2>
          <div className="row g-3">
            {CULTURE.map(({ key, label }) => (
              <div className="col-md-4" key={key}>
                <StandardInput
                  label={label}
                  name={key}
                  value={culture[key]}
                  onChange={(v) => setCulture((c) => ({ ...c, [key]: v }))}
                  showError={showError}
                  validations={PersonValidations[key]}
                  list={`suggest_${key}`}
                />
                <datalist id={`suggest_${key}`}>
                  {(suggestions[key] || []).map((s) => (
                    <option key={s} value={s} />
                  ))}
                </datalist>
              </div>
            ))}
          </div>
        </section>

        <section className="ft_box form_section" aria-labelledby="sec_contact">
          <h2 className="h6" id="sec_contact">
            Contact &amp; notes
          </h2>
          <div className="row g-3">
            <div className="col-md-6">
              <StandardInput
                label="Phone"
                name="phone"
                type="tel"
                value={phone}
                onChange={setPhone}
                showError={showError}
                validations={PersonValidations.phone}
              />
            </div>
            <div className="col-md-6">
              <StandardInput
                label="Email"
                name="email"
                type="email"
                value={email}
                onChange={setEmail}
                showError={showError}
                validations={PersonValidations.email}
              />
            </div>
            <div className="col-12">
              <StandardTextarea
                label="Notes"
                name="notes"
                value={notes}
                onChange={setNotes}
                rows={4}
                showError={showError}
                validations={PersonValidations.notes}
              />
            </div>
          </div>
        </section>

        <div className="d-flex gap-2 form_actions">
          <StandardButton
            type="submit"
            label="Save"
            isLoading={isSaving === "save"}
            disabled={!!isSaving}
          />
          <ConditionalRender condition={!isEdit && relativeOf}>
            <StandardButton
              label="Save & add another"
              variant="outline-secondary"
              isLoading={isSaving === "another"}
              disabled={!!isSaving}
              onClick={() => save(true)}
            />
          </ConditionalRender>
          <Link to={cancelTo} className="btn btn-link">
            Cancel
          </Link>
          <ConditionalRender condition={tree?.usage?.peopleLimit}>
            <span className="ms-auto small text-muted align-self-center">
              {tree?.usage?.people} of {tree?.usage?.peopleLimit} people used
            </span>
          </ConditionalRender>
        </div>
      </Form>
    </div>
  );
};

export default PersonForm;
