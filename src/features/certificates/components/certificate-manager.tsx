"use client";

import { useState } from "react";
import { RowActions } from "@/components/admin/row-actions";
import { useRunAction } from "@/components/admin/use-run-action";
import { publicMediaUrl } from "@/features/media/public-url";
import { deleteCertificate } from "../actions";
import type { Certificate } from "../schema";
import { CertificateForm } from "./certificate-form";

type RowProps = {
  certificate: Certificate;
  publicBaseUrl: string;
  onNotice: (message: string) => void;
};

function CertificateRow({ certificate, publicBaseUrl, onNotice }: RowProps) {
  const [editing, setEditing] = useState(false);
  const { run, error, pending } = useRunAction();
  const { id, title, media } = certificate;

  if (editing) {
    return (
      <CertificateForm
        certificate={certificate}
        publicBaseUrl={publicBaseUrl}
        onCancel={() => setEditing(false)}
        onSaved={() => {
          setEditing(false);
          onNotice(`Saved ${title}.`);
        }}
      />
    );
  }

  return (
    <article aria-label={title} className="flex flex-col gap-2 rounded border p-4">
      <h3 className="font-bold">{title}</h3>
      <a
        href={publicMediaUrl(media, undefined, publicBaseUrl)}
        target="_blank"
        rel="noreferrer"
        className="self-start underline"
      >
        View PDF
      </a>
      <RowActions
        subject={title}
        pending={pending}
        error={error}
        onEdit={() => setEditing(true)}
        onDelete={() =>
          run(
            () => deleteCertificate(id),
            () => onNotice(`Deleted ${title}.`),
          )
        }
      />
    </article>
  );
}

type CertificateManagerProps = {
  certificates: readonly Certificate[];
  publicBaseUrl: string;
};

export function CertificateManager({ certificates, publicBaseUrl }: CertificateManagerProps) {
  const [notice, setNotice] = useState("");
  const [newFormKey, setNewFormKey] = useState(0);

  return (
    <div className="flex max-w-3xl flex-col gap-6">
      <p role="status">{notice}</p>
      <section aria-labelledby="add-certificate-heading" className="flex flex-col gap-3">
        <h2 id="add-certificate-heading" className="text-xl font-bold">
          Add certificate
        </h2>
        <CertificateForm
          key={newFormKey}
          publicBaseUrl={publicBaseUrl}
          onSaved={() => {
            setNewFormKey((key) => key + 1);
            setNotice("Certificate added.");
          }}
        />
      </section>
      <section aria-labelledby="certificates-heading" className="flex flex-col gap-3">
        <h2 id="certificates-heading" className="text-xl font-bold">
          Entries
        </h2>
        {certificates.length === 0 ? <p>No certificates yet</p> : null}
        {certificates.map((certificate) => (
          <CertificateRow
            key={certificate.id}
            certificate={certificate}
            publicBaseUrl={publicBaseUrl}
            onNotice={setNotice}
          />
        ))}
      </section>
    </div>
  );
}
