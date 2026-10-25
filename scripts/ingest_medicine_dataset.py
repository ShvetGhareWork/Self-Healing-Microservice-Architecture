

import csv
import os
import subprocess
import sys
import time

CSV_FILE = os.path.join(os.path.dirname(os.path.dirname(os.path.abspath(__file__))), 
                        "medicine-dataset", "Extensive_A_Z_medicines_dataset_of_India.csv")

def run_ingestion():
    if not os.path.exists(CSV_FILE):
        print(f"Error: Dataset not found at {CSV_FILE}")
        sys.exit(1)

    print(f"Starting ingestion from: {CSV_FILE}")
    start_time = time.time()

    # Step 1: Truncate existing medicine_catalog to ensure clean reload
    print("Clearing existing records in medicine_catalog...")
    trunc_cmd = ["docker", "exec", "postgres-db", "psql", "-U", "postgres", "-d", "heal_clinical", "-c", "TRUNCATE TABLE medicine_catalog;"]
    res = subprocess.run(trunc_cmd, capture_output=True, text=True)
    if res.returncode != 0:
        print("Failed to truncate table:", res.stderr)
        sys.exit(1)

    # Step 2: Prepare COPY command via STDIN
    copy_sql = (
        r"\copy medicine_catalog ("
        r"medicine_id, name, price, is_discontinued, manufacturer_name, type, pack_size_label, "
        r"short_composition1, short_composition2, substitute0, substitute1, substitute2, substitute3, substitute4, "
        r"side_effects, use0, use1, use2, use3, use4, chemical_class, habit_forming, therapeutic_class, action_class"
        r") FROM STDIN WITH (FORMAT csv, DELIMITER E'\t', NULL '\N', QUOTE E'\b');"
    )

    psql_cmd = ["docker", "exec", "-i", "postgres-db", "psql", "-U", "postgres", "-d", "heal_clinical", "-c", copy_sql]
    proc = subprocess.Popen(psql_cmd, stdin=subprocess.PIPE, stdout=subprocess.PIPE, stderr=subprocess.PIPE, text=True, encoding="utf-8")

    total_rows = 0
    skipped_rows = 0
    seen_ids = set()

    def clean_field(val):
        if val is None:
            return r"\N"
        cleaned = str(val).strip().replace("\r", " ").replace("\n", " ").replace("\t", " ")
        return cleaned if cleaned else r"\N"

    with open(CSV_FILE, "r", encoding="utf-8", errors="replace") as f:
        reader = csv.reader(f)
        headers = next(reader, None)

        for row in reader:
            if not row or len(row) < 2:
                skipped_rows += 1
                continue

            try:
                med_id = int(row[0].strip())
            except (ValueError, IndexError):
                skipped_rows += 1
                continue

            if med_id in seen_ids:
                skipped_rows += 1
                continue
            seen_ids.add(med_id)

            name = clean_field(row[1]) if len(row) > 1 else r"\N"
            if name == r"\N":
                skipped_rows += 1
                continue

            # Price
            price_str = row[2].strip() if len(row) > 2 else ""
            try:
                price = f"{float(price_str):.2f}" if price_str else r"\N"
            except ValueError:
                price = r"\N"

            # Discontinued
            is_disc = "true" if len(row) > 3 and row[3].strip().lower() in ("true", "1") else "false"

            # Manufacturer, type, pack
            mfg = clean_field(row[4]) if len(row) > 4 else r"\N"
            m_type = clean_field(row[5]) if len(row) > 5 else r"\N"
            pack = clean_field(row[6]) if len(row) > 6 else r"\N"

            # Compositions
            comp1 = clean_field(row[7]) if len(row) > 7 else r"\N"
            comp2 = clean_field(row[8]) if len(row) > 8 else r"\N"

            # Substitutes
            sub0 = clean_field(row[9]) if len(row) > 9 else r"\N"
            sub1 = clean_field(row[10]) if len(row) > 10 else r"\N"
            sub2 = clean_field(row[11]) if len(row) > 11 else r"\N"
            sub3 = clean_field(row[12]) if len(row) > 12 else r"\N"
            sub4 = clean_field(row[13]) if len(row) > 13 else r"\N"

            # Side effects & uses
            side_eff = clean_field(row[14]) if len(row) > 14 else r"\N"
            use0 = clean_field(row[15]) if len(row) > 15 else r"\N"
            use1 = clean_field(row[16]) if len(row) > 16 else r"\N"
            use2 = clean_field(row[17]) if len(row) > 17 else r"\N"
            use3 = clean_field(row[18]) if len(row) > 18 else r"\N"
            use4 = clean_field(row[19]) if len(row) > 19 else r"\N"

            # Classes
            chem_class = clean_field(row[20]) if len(row) > 20 else r"\N"
            habit = "true" if len(row) > 21 and row[21].strip().lower() in ("yes", "true", "1") else "false"
            thera = clean_field(row[22]) if len(row) > 22 else r"\N"
            act = clean_field(row[23]) if len(row) > 23 else r"\N"

            line = "\t".join([
                str(med_id), name, price, is_disc, mfg, m_type, pack,
                comp1, comp2, sub0, sub1, sub2, sub3, sub4,
                side_eff, use0, use1, use2, use3, use4,
                chem_class, habit, thera, act
            ]) + "\n"

            proc.stdin.write(line)
            total_rows += 1

            if total_rows % 50000 == 0:
                elapsed = time.time() - start_time
                print(f"Processed {total_rows:,} records ({elapsed:.1f}s elapsed)...")

    proc.stdin.close()
    stdout, stderr = proc.communicate()
    elapsed = time.time() - start_time

    if proc.returncode != 0:
        print("COPY failed with code", proc.returncode)
        print("STDERR:", stderr)
        sys.exit(1)

    print(f"\nIngestion Complete! Ingested {total_rows:,} records in {elapsed:.2f} seconds.")
    if skipped_rows > 0:
        print(f"Skipped rows (duplicates/malformed): {skipped_rows:,}")

    # Verify count in DB
    verify_cmd = ["docker", "exec", "postgres-db", "psql", "-U", "postgres", "-d", "heal_clinical", "-t", "-c", "SELECT count(*) FROM medicine_catalog;"]
    verify_res = subprocess.run(verify_cmd, capture_output=True, text=True)
    print(f"Verified row count in PostgreSQL: {verify_res.stdout.strip()}")

if __name__ == "__main__":
    run_ingestion()
