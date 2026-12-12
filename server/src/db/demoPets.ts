import type { PetInput } from "../pets/petSchema";

type DemoPet = [name: string, species: PetInput["species"], breed: string | null, owner: string, phone: string, food: string | null, medication: string | null];

// Demo patients, enough to page through. 'OC Raw' matches a real FDA pet-food recall
// (Nov 2026), so the agent has something genuine to find. Medications stay within a few
// active ingredients on purpose: the scan looks each (ingredient, species) up once, which
// keeps it well inside openFDA's 1,000 requests/day limit for callers without an API key.
const DEMO_PETS: DemoPet[] = [
  ["Bruno", "Dog", "Labrador Retriever", "Anita Sharma", "+1 555 0101", "Purina Pro Plan", "carprofen"],
  ["Misty", "Cat", "Siamese", "Rahul Verma", "+1 555 0102", "Royal Canin", "meloxicam"],
  ["Rocky", "Dog", "German Shepherd", "Priya Nair", "+1 555 0103", "OC Raw", "oclacitinib"],
  ["Luna", "Cat", "Persian", "James Carter", "+1 555 0104", "Hill's Science Diet", "gabapentin"],
  ["Max", "Dog", "Beagle", "Sofia Garcia", "+1 555 0105", "OC Raw", "fluralaner"],
  ["Coco", "Dog", "Poodle", "Wei Chen", "+1 555 0106", "Blue Buffalo", null],
  ["Bella", "Dog", "Golden Retriever", "Emily Johnson", "+1 555 0107", "Orijen", "carprofen"],
  ["Charlie", "Dog", "French Bulldog", "Emily Johnson", "+1 555 0107", "Royal Canin", null],
  ["Simba", "Cat", "Maine Coon", "Arjun Mehta", "+1 555 0108", "OC Raw", null],
  ["Daisy", "Dog", "Dachshund", "Hannah Lee", "+1 555 0109", "Wellness", "oclacitinib"],
  ["Oliver", "Cat", "British Shorthair", "Hannah Lee", "+1 555 0109", "Iams", "meloxicam"],
  ["Cooper", "Dog", "Border Collie", "Michael Brown", "+1 555 0110", "Taste of the Wild", "fluralaner"],
  ["Nala", "Cat", "Bengal", "Fatima Khan", "+1 555 0111", "Royal Canin", "gabapentin"],
  ["Teddy", "Dog", "Shih Tzu", "Grace Kim", "+1 555 0112", "Pedigree", null],
  ["Milo", "Cat", "Ragdoll", "Daniel Wilson", "+1 555 0113", "Hill's Science Diet", null],
  ["Zeus", "Dog", "Rottweiler", "Carlos Ruiz", "+1 555 0114", "Purina Pro Plan", "carprofen"],
  ["Pepper", "Dog", "Schnauzer", "Olivia Martin", "+1 555 0115", "Blue Buffalo", "oclacitinib"],
  ["Cleo", "Cat", "Sphynx", "Olivia Martin", "+1 555 0115", "Wellness", null],
  ["Thumper", "Other", "Holland Lop rabbit", "Sara Thomas", "+1 555 0116", "Oxbow", null],
  ["Duke", "Dog", "Boxer", "Kevin Patel", "+1 555 0117", "Orijen", "fluralaner"],
  ["Lily", "Cat", "Scottish Fold", "Meera Iyer", "+1 555 0118", "Royal Canin", "meloxicam"],
  ["Buddy", "Dog", "Cocker Spaniel", "Tom Anderson", "+1 555 0119", "Iams", null],
  ["Shadow", "Cat", "Domestic Shorthair", "Tom Anderson", "+1 555 0119", "Purina Pro Plan", "gabapentin"],
  ["Rosie", "Dog", "Cavalier King Charles", "Laura White", "+1 555 0120", "Hill's Science Diet", "carprofen"],
  ["Kiwi", "Other", "Cockatiel", "Laura White", "+1 555 0120", null, null],
  ["Bear", "Dog", "Bernese Mountain Dog", "Nikhil Rao", "+1 555 0121", "Taste of the Wild", "carprofen"],
  ["Ginger", "Cat", "Abyssinian", "Chloe Davis", "+1 555 0122", "Wellness", null],
  ["Toby", "Dog", "Pug", "Ahmed Hassan", "+1 555 0123", "Pedigree", "oclacitinib"],
  ["Willow", "Cat", "Norwegian Forest", "Isabella Moore", "+1 555 0124", "Royal Canin", null],
  ["Ranger", "Dog", "Australian Shepherd", "Ryan Clark", "+1 555 0125", "OC Raw", "fluralaner"],
  ["Peanut", "Other", "Guinea pig", "Ananya Gupta", "+1 555 0126", "Oxbow", null],
  ["Sophie", "Dog", "Yorkshire Terrier", "Ethan Lewis", "+1 555 0127", "Blue Buffalo", null],
];

export const demoPets: PetInput[] = DEMO_PETS.map(([name, species, breed, owner_name, owner_phone, food_brand, medication]) => ({
  name,
  species,
  breed,
  owner_name,
  owner_phone,
  food_brand,
  medication,
}));
