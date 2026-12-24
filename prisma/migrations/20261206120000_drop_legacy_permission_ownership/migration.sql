-- DropForeignKey
ALTER TABLE "Permission" DROP CONSTRAINT "Permission_email_fkey";

-- DropForeignKey
ALTER TABLE "ownership" DROP CONSTRAINT "ownership_email_fkey";

-- DropForeignKey
ALTER TABLE "_ListingToPermission" DROP CONSTRAINT "_ListingToPermission_A_fkey";

-- DropForeignKey
ALTER TABLE "_ListingToPermission" DROP CONSTRAINT "_ListingToPermission_B_fkey";

-- DropForeignKey
ALTER TABLE "_PermissionToWeb" DROP CONSTRAINT "_PermissionToWeb_A_fkey";

-- DropForeignKey
ALTER TABLE "_PermissionToWeb" DROP CONSTRAINT "_PermissionToWeb_B_fkey";

-- DropForeignKey
ALTER TABLE "_OwnershipToWeb" DROP CONSTRAINT "_OwnershipToWeb_A_fkey";

-- DropForeignKey
ALTER TABLE "_OwnershipToWeb" DROP CONSTRAINT "_OwnershipToWeb_B_fkey";

-- DropTable
DROP TABLE "Permission";

-- DropTable
DROP TABLE "ownership";

-- DropTable
DROP TABLE "_ListingToPermission";

-- DropTable
DROP TABLE "_PermissionToWeb";

-- DropTable
DROP TABLE "_OwnershipToWeb";

