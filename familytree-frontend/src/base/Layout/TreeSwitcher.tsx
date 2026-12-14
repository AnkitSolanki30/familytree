import { useState } from "react";
import { Dropdown } from "react-bootstrap";
import { useSelector } from "react-redux";
import { useNavigate } from "react-router-dom";
import CreateTreeModel from "../Models/CreateTreeModel/CreateTreeModel";
import { HOME, SETTINGS } from "../../constants/RouteUrls";
import { useAppDispatch } from "../../redux/HooksRedux";
import { loadSession } from "../../redux/CommonAPI/CommonActions";
import { ConditionalRender, ROLE_LABELS } from "../../utils/helpers";

/** Top-bar dropdown: my trees with role, switch, create, restore. */
const TreeSwitcher = () => {
  const dispatch = useAppDispatch();
  const navigate = useNavigate();
  const trees: any[] = useSelector((state: any) => state.common.trees || []);
  const currentTree = useSelector((state: any) => state.common.currentTree || null);
  const [showCreate, setShowCreate] = useState(false);

  const switchTo = async (treeId: string) => {
    try {
      await dispatch(loadSession(treeId));
      navigate(HOME);
    } catch (error) {
      console.error("catch error", error);
    }
  };

  return (
    <>
      <Dropdown>
        <Dropdown.Toggle variant="light" className="tree_switcher_toggle" id="tree_switcher">
          {currentTree?.name || "Choose a tree"}
        </Dropdown.Toggle>
        <Dropdown.Menu>
          <Dropdown.Header>Your family trees</Dropdown.Header>
          {trees.map((tree) => (
            <Dropdown.Item
              key={tree._id}
              active={tree._id === currentTree?._id}
              onClick={() => switchTo(tree._id)}
              className="d-flex justify-content-between gap-3"
            >
              <span>{tree.name}</span>
              <span className="small opacity-75">{ROLE_LABELS[tree.role]}</span>
            </Dropdown.Item>
          ))}
          <ConditionalRender condition={trees.length}>
            <Dropdown.Divider />
          </ConditionalRender>
          <Dropdown.Item onClick={() => setShowCreate(true)}>+ New tree</Dropdown.Item>
          <Dropdown.Item onClick={() => navigate(`${SETTINGS}?tab=deleted`)}>Restore a deleted tree</Dropdown.Item>
        </Dropdown.Menu>
      </Dropdown>
      <ConditionalRender condition={showCreate}>
        <CreateTreeModel
          onClose={() => setShowCreate(false)}
          onCreated={(treeId) => {
            setShowCreate(false);
            switchTo(treeId);
          }}
        />
      </ConditionalRender>
    </>
  );
};

export default TreeSwitcher;
