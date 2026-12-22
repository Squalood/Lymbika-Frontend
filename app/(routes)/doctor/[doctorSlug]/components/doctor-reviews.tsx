import { Separator } from "@/components/ui/separator";
import { Star } from "lucide-react";
import DoctorComment from "./doctor-comment";
import { ReviewType } from "@/types/review";
import ReviewForm from "@/components/review-form";
import { UserType } from "@/types/user";

type Props = {
  doctor: { id: number };
  /** Las pide la página en el servidor, así salen en el HTML. */
  reviews: ReviewType[];
  userData?: UserType | null;
};

const DoctorReviews = ({ doctor, reviews, userData }: Props) => {

  if (reviews.length === 0) {
    return (
      <div id="reviews" className="w-full scroll-mt-24 px-5 py-8 sm:px-0 sm:py-10">
        <h2 className="mb-4 text-2xl font-bold tracking-tight text-navy sm:text-3xl">Reseñas de pacientes</h2>
        <p>No hay reseñas aún para este doctor.</p>
        <ReviewForm user={userData?.id} doctor={doctor.id} />
      </div>
    );
  }

  // Calcular promedios
  const total = reviews.length;
  const sum = reviews.reduce(
    (acc, review) => {
      acc.waitingTime += review.waitingTime;
      acc.recommend += review.recommend;
      acc.bedsideManner += review.bedsideManner;
      acc.visitAgain += review.visitAgain;
      return acc;
    },
    { waitingTime: 0, recommend: 0, bedsideManner: 0, visitAgain: 0 }
  );

  const avgWaitingTime = sum.waitingTime / total;
  const avgRecommend = sum.recommend / total;
  const avgBedside = sum.bedsideManner / total;
  const avgVisitAgain = sum.visitAgain / total;
  const avgTotal = (avgWaitingTime + avgRecommend + avgBedside + avgVisitAgain) / 4;

  const stars = Array.from({ length: 5 }, (_, i) => (
    <Star
      key={i}
      className={`w-5 h-5 ${i < Math.round(avgTotal) ? "fill-yellow-400 stroke-yellow-400" : "stroke-gray-300"}`}
    />
  ));

  return (
    <div id="reviews" className="w-full scroll-mt-24 px-5 py-8 sm:px-0 sm:py-10">
      <h2 className="mb-4 flex items-center gap-1 text-2xl font-bold tracking-tight text-navy sm:text-3xl">
        Reseñas de pacientes
        <span title="Basado en comentarios de pacientes" className="text-gray-400 cursor-help">ⓘ</span>
      </h2>

      <div className="flex flex-col sm:flex-row justify-between">
        <div className="flex flex-col items-start gap-2 mb-6 sm:mb-0">
          <p className="text-sm text-gray-600">Calificación General</p>
          <div className="flex items-center gap-2">
            <div className="flex">{stars}</div>
            <span className="text-xl font-semibold text-gray-800">{avgTotal.toFixed(1)}</span>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-y-2 text-sm text-gray-700">
          <ReviewRow label="Tiempo de espera" value={avgWaitingTime} />
          <ReviewRow label="¿Lo recomendaría?" value={avgRecommend} />
          <ReviewRow label="Trato con el paciente" value={avgBedside} />
          <ReviewRow label="¿Visitaría de nuevo?" value={avgVisitAgain} />
        </div>
      </div>

      <div className="mt-8">
        <Separator />
      </div>

      <div className="mt-6 space-y-8">
        {reviews.map((review) => (
          <DoctorComment key={review.id} review={review} />
        ))}
      </div>

      <ReviewForm user={userData?.id} doctor={doctor.id} />
    </div>
  );
};

const ReviewRow = ({ label, value }: { label: string; value: number }) => (
  <div className="flex justify-between pr-4">
    <span>{label}</span>
    <strong className="text-gray-900">{value.toFixed(1)}</strong>
  </div>
);

export default DoctorReviews;
