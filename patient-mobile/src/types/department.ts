export interface Department {
  id: number;
  name: string;
  headDoctorId?: number | null;
  doctorIds?: number[];
}

