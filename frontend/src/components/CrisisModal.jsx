import React, { useEffect } from "react";
import { INDIAN_EMERGENCY_RESOURCES } from "../utils/crisisDetection";

export default function CrisisModal({ isOpen, onClose }) {
  useEffect(() => {
    if (!isOpen) return undefined;
    const handleKeyDown = (e) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  return (
    <div
      className="modal-backdrop"
      onClick={onClose}
      role="presentation"
    >
      <div
        className="modal-card"
        role="dialog"
        aria-modal="true"
        aria-labelledby="crisis-modal-title"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="modal-header">
          <h2 id="crisis-modal-title" className="crisis-title">
            You are not alone 💛
          </h2>
          <button
            type="button"
            className="icon-close-btn"
            onClick={onClose}
            aria-label="Close crisis support modal"
          >
            ✕
          </button>
        </div>

        <p className="crisis-lead">
          If you are in immediate danger or feeling unable to stay safe, please
          contact emergency services or speak with a trained counselor right now.
        </p>

        <ul className="helpline-list">
          {INDIAN_EMERGENCY_RESOURCES.map((item) => (
            <li key={item.number} className="helpline-item">
              <div className="helpline-name">{item.name}</div>
              <div className="helpline-numbers">
                <a className="helpline-link" href={`tel:${item.number}`}>
                  Call {item.number}
                </a>
                {item.alternate && (
                  <>
                    {" · "}
                    <a className="helpline-link" href={`tel:${item.alternate}`}>
                      {item.alternate}
                    </a>
                  </>
                )}
              </div>
              <div className="helpline-desc">{item.description}</div>
            </li>
          ))}
        </ul>

        <div className="crisis-disclaimer">
          <strong>Important:</strong> HereForYou is an AI support companion. It
          does not diagnose, treat, or replace licensed mental health
          professionals or emergency services.
        </div>

        <button
          type="button"
          className="btn-primary"
          onClick={onClose}
        >
          Close
        </button>
      </div>
    </div>
  );
}
