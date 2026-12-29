const aliases: Record<string, string[]> = {
  registerNumber: ["registernumber", "registerno", "registrationnumber", "registrationno", "rollnumber", "rollno"],
  name: ["name", "studentname", "fullname"],
  phone: ["phone", "phonenumber", "mobile", "mobilenumber", "contactnumber"],
  department: ["department", "dept"],
  college: ["college", "collegename"],
  email: ["email", "emailaddress"]
};

export function studentImportRow(row: Record<string, unknown>) {
  const cells = new Map(Object.entries(row).map(([key, value]) => [
    key.toLowerCase().replace(/[^a-z0-9]/g, ""), value
  ]));
  function value(field: string) {
    for (const key of aliases[field]) {
      const cell = cells.get(key);
      if (cell !== undefined && cell !== null && String(cell).trim()) return String(cell).trim();
    }
    return "";
  }
  return {
    registerNumber: value("registerNumber"), name: value("name"), phone: value("phone"),
    department: value("department"), college: value("college"), email: value("email") || undefined
  };
}
