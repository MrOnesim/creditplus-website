import { describe, it, expect } from "vitest";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { HelmetProvider } from "react-helmet-async";
import Apply from "./Apply";
import { LanguageProvider } from "../lib/LanguageContext";

function renderApply() {
  localStorage.setItem("creditplus-lang", "es");
  return render(
    <LanguageProvider>
      <HelmetProvider>
        <Apply />
      </HelmetProvider>
    </LanguageProvider>,
  );
}

describe("Apply page", () => {
  it("affiche le stepper avec 4 étapes", () => {
    renderApply();
    expect(screen.getByText("Su préstamo")).toBeInTheDocument();
    expect(screen.getByText("Su identidad")).toBeInTheDocument();
    expect(screen.getByText("Su situación")).toBeInTheDocument();
    expect(screen.getByText("Resumen")).toBeInTheDocument();
  });

  it("affiche le bouton Continuer au départ", () => {
    renderApply();
    expect(screen.getByText("Continuar")).toBeInTheDocument();
  });

  it("affiche les options de type de prêt", () => {
    renderApply();
    expect(screen.getByText("Préstamo personal")).toBeInTheDocument();
    expect(screen.getByText("Préstamo profesional")).toBeInTheDocument();
  });

  it("passe à l'étape suivante et affiche les champs identité", async () => {
    const user = userEvent.setup();
    renderApply();

    await user.click(screen.getByText("Continuar"));

    expect(screen.getByText("Nombre")).toBeInTheDocument();
    expect(screen.getByText("Apellido")).toBeInTheDocument();
    expect(screen.getByText("Correo electrónico")).toBeInTheDocument();
  });

  it("affiche les erreurs de validation sur l'étape identité", async () => {
    const user = userEvent.setup();
    renderApply();

    await user.click(screen.getByText("Continuar"));
    await user.click(screen.getByText("Continuar"));

    expect(screen.getByText("Indique su nombre")).toBeInTheDocument();
    expect(screen.getByText("Indique su apellido")).toBeInTheDocument();
    expect(screen.getByText("Indique su email")).toBeInTheDocument();
  });

  it("affiche le récapitulatif à l'étape 4", async () => {
    const user = userEvent.setup();
    renderApply();

    await user.click(screen.getByText("Continuar"));

    await user.type(screen.getByPlaceholderText("Camille"), "Jean");
    await user.type(screen.getByPlaceholderText("Rousseau"), "Dupont");
    await user.type(screen.getByPlaceholderText("camille@email.com"), "jean@test.com");
    await user.type(screen.getByPlaceholderText("7123 4567"), "712345678");
    await user.type(screen.getByPlaceholderText("Zaragoza"), "Zaragoza");
    await user.type(screen.getByLabelText("Fecha de nacimiento"), "1990-05-15");

    await user.click(screen.getByText("Continuar"));
    const incomeInput = screen.getAllByRole("spinbutton")[0];
    await user.type(incomeInput, "3000");

    await user.click(screen.getByText("Continuar"));

    expect(screen.getByText("Verifique su solicitud")).toBeInTheDocument();
    expect(screen.getByText("Enviar mi solicitud")).toBeInTheDocument();
  });
});
